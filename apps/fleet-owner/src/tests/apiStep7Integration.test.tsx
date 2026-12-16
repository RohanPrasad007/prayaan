import { readyFleetFixture } from './fixtures/fleet-identity';
import { STORAGE_KEYS } from '@/data';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { localStore } from '@/data';
import {
  render,
  screen,
  waitFor,
  fireEvent,
  within,
} from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { httpClient } from '@/api/client/httpClient';
import { apiAssignmentRepository } from '@/api/repositories/apiAssignment.repository';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { assignmentService } from '@/services/assignment.service';
import { vehicleService } from '@/services/vehicle.service';
import { driverService } from '@/services/driver.service';
import { AssignmentDetailPage } from '@/app/(portal)/assignments/[id]/view';
import { ReassignPage } from '@/app/(portal)/assignments/[id]/reassign/view';
import { AuthProvider } from '@/context/AuthContext';
import { ApiError } from '@/api/client/apiError';
import { createSuccessFeedback } from '@/services/operationFeedback';

describe('Step 7: Reassignment, Cancellation & Incidents Review API Integration', () => {
  let originalFetch: typeof global.fetch;

  beforeEach(async () => {
    originalFetch = global.fetch;
    localStorage.clear();
    localStore.clear();
    vi.restoreAllMocks();

    // Authenticate demo session
    localStore.set(STORAGE_KEYS.AUTH_SESSION, {
      fleetContext: readyFleetFixture(),
      userId: 'user-001',
      phone: '+919823044812',
      email: 'owner@prayaan.in',
      token: 'token-test',
      active: true,
      signedInAt: new Date().toISOString(),
      user: {
        userId: 'user-001',
        email: 'owner@prayaan.in',
        businesses: [
          {
            id: '550e8400-e29b-41d4-a716-446655440000',
            kind: 'FLEET_OWNER',
            capabilities: ['FLEET_OPERATOR'],
          },
        ],
      },
    });
    const validUuid = '550e8400-e29b-41d4-a716-446655440000';
    const currentSession = localStore.get<any>(STORAGE_KEYS.AUTH_SESSION, null);
    if (currentSession) {
      currentSession.user = {
        userId: 'user-001',
        email: currentSession.email || 'owner@vt.in',
        businesses: [
          {
            id: validUuid,
            kind: 'FLEET_OWNER',
            capabilities: ['FLEET_OPERATOR'],
          },
        ],
      };
      localStore.set(STORAGE_KEYS.AUTH_SESSION, currentSession);
    }
    apiOwnerRepository.setActiveBusinessId(validUuid);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  // ──────────────────────────────────────────────────────────────────────────
  // A. Trip Reassignment
  // ──────────────────────────────────────────────────────────────────────────

  it('1. sends POST /api/v1/trips/:tripId/reassign with exact payload and Idempotency-Key header', async () => {
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValueOnce({
      id: 'asg-reassigned-01',
      public_ref: 'ASN-0131-R',
      trip_id: 'trp-0131',
      vehicle_id: 'veh-new-01',
      vehicle_registration: 'OD-02-EE-9999',
      driver_id: 'drv-new-01',
      driver_name: 'Prakash Jena',
      status: 'AWAITING_ACK',
      category: 'AWAITING ACK',
      reassignment_record: {
        id: 'reasg-rec-1',
        assignmentId: 'asg-current-01',
        previousDriverId: 'drv-old-01',
        previousDriverName: 'Old Driver',
        newDriverId: 'drv-new-01',
        newDriverName: 'Prakash Jena',
        reason: 'Driver delayed at origin',
        reassignedAt: new Date().toISOString(),
      },
    });

    const res = await apiAssignmentRepository.reassign({
      tripId: 'trp-0131',
      currentAssignmentId: 'asg-current-01',
      newDriverId: 'drv-new-01',
      newVehicleId: 'veh-new-01',
      reason: 'Driver delayed at origin',
    });

    expect(postSpy).toHaveBeenCalledWith(
      '/api/v1/trips/trp-0131/reassign',
      {
        currentAssignmentId: 'asg-current-01',
        driverId: 'drv-new-01',
        vehicleId: 'veh-new-01',
        reason: 'Driver delayed at origin',
      },
      expect.objectContaining({
        idempotencyKey: expect.stringMatching(/^reasg-/),
      }),
    );

    expect(res.assignment.id).toBe('asg-reassigned-01');
    expect(res.assignment.driverName).toBe('Prakash Jena');
  });

  it('2. defaults to documented reason "Fleet owner operational reassignment" when reason is blank', async () => {
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValueOnce({
      id: 'asg-reassigned-02',
      status: 'AWAITING_ACK',
    });

    await apiAssignmentRepository.reassign({
      tripId: 'trp-0131',
      currentAssignmentId: 'asg-current-02',
      driverId: 'drv-02',
      vehicleId: 'veh-02',
      reason: '   ',
    });

    expect(postSpy).toHaveBeenCalledWith(
      '/api/v1/trips/trp-0131/reassign',
      expect.objectContaining({
        reason: 'Fleet owner operational reassignment',
      }),
      expect.anything(),
    );
  });

  it('3. surfaces 409 conflict when driver or vehicle is ineligible without masking', async () => {
    vi.spyOn(httpClient, 'post').mockRejectedValueOnce(
      new ApiError({
        message:
          'Driver Ramesh Behera is currently off duty and cannot be assigned.',
        status: 409,
        code: 'VALIDATION_ERROR',
      }),
    );

    await expect(
      apiAssignmentRepository.reassign({
        tripId: 'trp-0131',
        currentAssignmentId: 'asg-current-01',
        driverId: 'drv-ineligible',
        vehicleId: 'veh-01',
      }),
    ).rejects.toThrow('Driver Ramesh Behera is currently off duty');
  });

  // ──────────────────────────────────────────────────────────────────────────
  // B. Assignment Cancellation
  // ──────────────────────────────────────────────────────────────────────────

  it('4. sends POST /api/v1/assignments/:id/cancel with empty body', async () => {
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValueOnce({});

    await apiAssignmentRepository.cancelAssignment('asg-0131');

    expect(postSpy).toHaveBeenCalledWith('/api/v1/assignments/asg-0131/cancel');
  });

  // ──────────────────────────────────────────────────────────────────────────
  // C. Load Events
  // ──────────────────────────────────────────────────────────────────────────

  it('5. fetches load events via GET /api/v1/trips/:tripId/load-events and maps weight variance', async () => {
    const getSpy = vi.spyOn(httpClient, 'get').mockResolvedValueOnce([
      {
        id: 'le-001',
        trip_id: 'trp-0128',
        consignment_id: 'cns-01',
        driver_id: 'drv-01',
        kind: 'LOAD',
        planned_weight_kg: 18400,
        actual_weight_kg: 17900,
        planned_package_count: 320,
        actual_package_count: 318,
        status: 'DISCREPANCY',
        discrepancy_note: 'Scale variance -500 kg',
        created_at: '2026-10-31T08:50:00Z',
      },
    ]);

    const events = await apiAssignmentRepository.getLoadEvents('trp-0128');

    expect(getSpy).toHaveBeenCalledWith('/api/v1/trips/trp-0128/load-events');
    expect(events).toHaveLength(1);
    expect(events[0].plannedWeightKg).toBe(18400);
    expect(events[0].actualWeightKg).toBe(17900);
    expect(events[0].status).toBe('DISCREPANCY');
    expect(events[0].discrepancyNote).toBe('Scale variance -500 kg');
  });

  it('6. documents missing payload contract for resolveLoadEvent without sending guessed requests', async () => {
    await expect(
      apiAssignmentRepository.resolveLoadEvent('trp-0128', 'le-001'),
    ).rejects.toThrow(/unspecified in the API Integration Guide/i);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // D. Trip Incidents
  // ──────────────────────────────────────────────────────────────────────────

  it('7. fetches trip incidents via GET /api/v1/trips/:tripId/incidents', async () => {
    const getSpy = vi.spyOn(httpClient, 'get').mockResolvedValueOnce([
      {
        id: 'inc-0128',
        public_ref: 'INC-0128',
        trip_id: 'trp-0128',
        category: 'WEIGHT_DISCREPANCY',
        severity: 'MEDIUM',
        status: 'OPEN',
        title: 'Scale difference at Mandi',
        description: 'Weighbridge variance 500kg',
        reported_by: 'Driver Ramesh',
        created_at: '2026-10-31T08:55:00Z',
      },
    ]);

    const incidents =
      await apiAssignmentRepository.getTripIncidents('trp-0128');

    expect(getSpy).toHaveBeenCalledWith('/api/v1/trips/trp-0128/incidents');
    expect(incidents).toHaveLength(1);
    expect(incidents[0].id).toBe('inc-0128');
    expect(incidents[0].category).toBe('WEIGHT_DISCREPANCY');
    expect(incidents[0].status).toBe('OPEN');
  });

  it('8. fetches incident details via GET /api/v1/incidents/:id', async () => {
    const getSpy = vi.spyOn(httpClient, 'get').mockResolvedValueOnce({
      id: 'inc-0128',
      public_ref: 'INC-0128',
      trip_id: 'trp-0128',
      status: 'OPEN',
      description: 'Detailed inspection of load slip',
      updates: [
        {
          id: 'upd-1',
          actor_name: 'Supervisor',
          message: 'Checking with shipper',
          created_at: '2026-10-31T09:00:00Z',
        },
      ],
    });

    const incident = await apiAssignmentRepository.getIncidentById('inc-0128');

    expect(getSpy).toHaveBeenCalledWith('/api/v1/incidents/inc-0128');
    expect(incident.id).toBe('inc-0128');
    expect(incident.updates).toHaveLength(1);
    expect(incident.updates[0].actorName).toBe('Supervisor');
  });

  it('9. updates and resolves incident via POST /api/v1/incidents/:id/updates with exact payload', async () => {
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValueOnce({
      id: 'inc-0128',
      status: 'RESOLVED',
      resolution_notes:
        'Shipper accepted -0.5t weight variance on revised invoice.',
      resolved_at: new Date().toISOString(),
    });

    const resolved = await apiAssignmentRepository.updateIncident('inc-0128', {
      status: 'RESOLVED',
      resolutionNotes:
        'Shipper accepted -0.5t weight variance on revised invoice.',
    });

    expect(postSpy).toHaveBeenCalledWith('/api/v1/incidents/inc-0128/updates', {
      status: 'RESOLVED',
      resolutionNotes:
        'Shipper accepted -0.5t weight variance on revised invoice.',
    });
    expect(resolved.status).toBe('RESOLVED');
  });

  // ──────────────────────────────────────────────────────────────────────────
  // E. LOCAL Mode Parity
  // ──────────────────────────────────────────────────────────────────────────

  // ──────────────────────────────────────────────────────────────────────────
  // F. UI Integration: Cancellation & Confirmation
  // ──────────────────────────────────────────────────────────────────────────

  it('11. UI: shows confirmation dialog before cancelling assignment and updates status upon confirmation', async () => {
    vi.spyOn(assignmentService, 'getAssignmentById').mockResolvedValue({
      id: 'TR-2026-0131',
      publicRef: 'ASN-0131',
      tripId: 'trp-0131',
      transportRequestId: 'TR-2026-0131',
      transportRequestRef: 'TR-2026-0131',
      ownerBusinessId: 'biz-001',
      vehicleId: 'OD-02-CD-1190',
      vehicleRegistration: 'OD-02-CD-1190',
      driverId: 'Sanjay-Nayak',
      driverName: 'Sanjay Nayak',
      status: 'AWAITING_ACK',
      category: 'AWAITING ACK',
      assignedBy: 'user-001',
      assignedAt: '2026-10-31T08:10:00Z',
      acknowledgementDueAt: '2026-10-31T09:10:00Z',
      milestoneDescription: 'Awaiting acknowledgement',
      lastUpdateDisplay: '09:41',
      createdAt: '2026-10-31T08:10:00Z',
    });

    vi.spyOn(assignmentService, 'getLoadEvents').mockResolvedValue([]);
    vi.spyOn(assignmentService, 'getTripIncidents').mockResolvedValue([]);

    const cancelSpy = vi
      .spyOn(assignmentService, 'safeCancelAssignment')
      .mockResolvedValue(
        createSuccessFeedback(
          {
            id: 'TR-2026-0131',
            publicRef: 'ASN-0131',
            tripId: 'trp-0131',
            transportRequestId: 'TR-2026-0131',
            transportRequestRef: 'TR-2026-0131',
            ownerBusinessId: 'biz-001',
            vehicleId: 'OD-02-CD-1190',
            vehicleRegistration: 'OD-02-CD-1190',
            driverId: 'Sanjay-Nayak',
            driverName: 'Sanjay Nayak',
            status: 'CANCELLED',
            category: 'COMPLETED',
            assignedBy: 'user-001',
            assignedAt: '2026-10-31T08:10:00Z',
            acknowledgementDueAt: '2026-10-31T09:10:00Z',
            milestoneDescription: 'Assignment cancelled',
            lastUpdateDisplay: 'Just now',
            createdAt: '2026-10-31T08:10:00Z',
          },
          'Assignment cancelled',
        ),
      );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/assignments/TR-2026-0131']}>
          <Routes>
            <Route path="/assignments/:id" element={<AssignmentDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('ASN-0131')).toBeInTheDocument();
      expect(screen.getByTestId('cancel-assignment-btn')).toBeInTheDocument();
    });

    // Click Cancel Assignment button
    fireEvent.click(screen.getByTestId('cancel-assignment-btn'));

    // Confirmation dialog appears
    expect(
      screen.getByTestId('cancel-confirmation-dialog'),
    ).toBeInTheDocument();

    // Confirm cancellation
    fireEvent.click(screen.getByTestId('confirm-cancel-btn'));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith('TR-2026-0131');
      expect(screen.getByText('CANCELLED')).toBeInTheDocument();
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // G. UI Integration: Load Events Display
  // ──────────────────────────────────────────────────────────────────────────

  it('12. UI: displays load events with weight and package variances', async () => {
    vi.spyOn(assignmentService, 'getAssignmentById').mockResolvedValue({
      id: 'TR-2026-0128',
      publicRef: 'ASN-0128',
      tripId: 'trp-0128',
      transportRequestId: 'TR-2026-0128',
      transportRequestRef: 'TR-2026-0128',
      ownerBusinessId: 'biz-001',
      vehicleId: 'OD-02-AB-4471',
      vehicleRegistration: 'OD-02-AB-4471',
      driverId: 'Ramesh-Behera',
      driverName: 'Ramesh Behera',
      status: 'DISCREPANCY',
      category: 'EXCEPTIONS',
      assignedBy: 'user-001',
      assignedAt: '2026-10-31T07:30:00Z',
      acknowledgementDueAt: '2026-10-31T08:30:00Z',
      milestoneDescription: 'Weight discrepancy',
      lastUpdateDisplay: '08:50',
      createdAt: '2026-10-31T07:30:00Z',
    });

    vi.spyOn(assignmentService, 'getLoadEvents').mockResolvedValue([
      {
        id: 'le-01',
        tripId: 'trp-0128',
        consignmentId: 'cns-01',
        driverId: 'drv-01',
        kind: 'LOAD',
        plannedWeightKg: 18400,
        actualWeightKg: 17900,
        plannedPackageCount: 320,
        actualPackageCount: 318,
        status: 'DISCREPANCY',
        discrepancyNote: 'Scale indicates 17.9 t (-500 kg)',
        createdAt: '2026-10-31T08:50:00Z',
      },
    ]);
    vi.spyOn(assignmentService, 'getTripIncidents').mockResolvedValue([]);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/assignments/TR-2026-0128']}>
          <Routes>
            <Route path="/assignments/:id" element={<AssignmentDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('load-events-section')).toBeInTheDocument();
      expect(screen.getByTestId('load-event-item-le-01')).toBeInTheDocument();
      expect(
        screen.getByText('Scale indicates 17.9 t (-500 kg)'),
      ).toBeInTheDocument();
      expect(screen.getByText('-0.5 t')).toBeInTheDocument();
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // H. UI Integration: Trip Incidents Review & Resolution Form
  // ──────────────────────────────────────────────────────────────────────────

  it('13. UI: opens incident modal, validates resolution notes, and submits resolution', async () => {
    vi.spyOn(assignmentService, 'getAssignmentById').mockResolvedValue({
      id: 'TR-2026-0128',
      publicRef: 'ASN-0128',
      tripId: 'trp-0128',
      transportRequestId: 'TR-2026-0128',
      transportRequestRef: 'TR-2026-0128',
      ownerBusinessId: 'biz-001',
      vehicleId: 'OD-02-AB-4471',
      vehicleRegistration: 'OD-02-AB-4471',
      driverId: 'Ramesh-Behera',
      driverName: 'Ramesh Behera',
      status: 'DISCREPANCY',
      category: 'EXCEPTIONS',
      assignedBy: 'user-001',
      assignedAt: '2026-10-31T07:30:00Z',
      acknowledgementDueAt: '2026-10-31T08:30:00Z',
      milestoneDescription: 'Discrepancy reported',
      lastUpdateDisplay: '08:55',
      createdAt: '2026-10-31T07:30:00Z',
    });

    vi.spyOn(assignmentService, 'getLoadEvents').mockResolvedValue([]);

    const mockIncident = {
      id: 'inc-0128',
      publicRef: 'INC-0128',
      tripId: 'trp-0128',
      category: 'WEIGHT_DISCREPANCY' as const,
      severity: 'MEDIUM' as const,
      status: 'OPEN' as const,
      title: 'Discrepancy: Loaded 17.9 t vs 18.4 t',
      description: 'Weighbridge slip indicates 17,900 kg instead of 18,400 kg.',
      reportedBy: 'Ramesh Behera',
      responseDueAt: '2026-10-31T12:00:00Z',
      updates: [],
      createdAt: '2026-10-31T08:55:00Z',
    };

    vi.spyOn(assignmentService, 'getTripIncidents').mockResolvedValue([
      mockIncident,
    ]);
    vi.spyOn(assignmentService, 'getIncidentById').mockResolvedValue(
      mockIncident,
    );

    const resolveSpy = vi
      .spyOn(assignmentService, 'safeUpdateIncident')
      .mockResolvedValue(
        createSuccessFeedback(
          {
            ...mockIncident,
            status: 'RESOLVED',
            resolutionNotes: 'Adjusted billing weight in freight invoice.',
            resolvedAt: new Date().toISOString(),
          },
          'Incident resolved',
        ),
      );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/assignments/TR-2026-0128']}>
          <Routes>
            <Route path="/assignments/:id" element={<AssignmentDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('trip-incidents-section')).toBeInTheDocument();
      expect(screen.getByTestId('incident-card-inc-0128')).toBeInTheDocument();
    });

    // Open incident modal
    fireEvent.click(screen.getByTestId('open-incident-btn-inc-0128'));

    await waitFor(() => {
      expect(screen.getByTestId('incident-modal-content')).toBeInTheDocument();
      expect(screen.getByTestId('incident-notes-input')).toBeInTheDocument();
    });

    // Validation: empty notes shows error
    fireEvent.click(screen.getByTestId('submit-incident-resolution-btn'));
    expect(screen.getByTestId('resolution-error-msg')).toHaveTextContent(
      'Resolution notes are required',
    );

    // Fill notes and submit
    fireEvent.change(screen.getByTestId('incident-notes-input'), {
      target: { value: 'Adjusted billing weight in freight invoice.' },
    });
    fireEvent.click(screen.getByTestId('submit-incident-resolution-btn'));

    await waitFor(() => {
      expect(resolveSpy).toHaveBeenCalledWith('inc-0128', {
        status: 'RESOLVED',
        resolutionNotes: 'Adjusted billing weight in freight invoice.',
      });
      expect(screen.getByTestId('incident-resolved-notes')).toHaveTextContent(
        'Adjusted billing weight in freight invoice.',
      );
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // I. UI Integration: Reassign Page Submission
  // ──────────────────────────────────────────────────────────────────────────

  it('14. UI: ReassignPage submits reassignment with replacement resources and navigates back', async () => {
    vi.spyOn(assignmentService, 'getAssignmentById').mockResolvedValue({
      id: 'TR-2026-0131',
      publicRef: 'ASN-0131',
      tripId: 'trp-0131',
      transportRequestId: 'TR-2026-0131',
      transportRequestRef: 'TR-2026-0131',
      ownerBusinessId: 'biz-001',
      vehicleId: 'OD-02-CD-1190',
      vehicleRegistration: 'OD-02-CD-1190',
      driverId: 'Sanjay-Nayak',
      driverName: 'Sanjay Nayak',
      status: 'ACK_OVERDUE',
      category: 'AWAITING ACK',
      assignedBy: 'user-001',
      assignedAt: '2026-10-31T08:10:00Z',
      acknowledgementDueAt: '2026-10-31T09:10:00Z',
      milestoneDescription: 'Awaiting acknowledgement',
      lastUpdateDisplay: '09:41',
      createdAt: '2026-10-31T08:10:00Z',
    });

    vi.spyOn(vehicleService, 'listVehicles').mockResolvedValue([
      {
        id: 'OD-02-CD-1190',
        publicRef: 'VEH-01',
        bodyType: 'CLOSED_CONTAINER',
        registrationNumber: 'OD-02-CD-1190',
        verificationStatus: 'VERIFIED',
        status: 'ON_ASSIGNMENT',
        categoryName: 'Container Truck',
        capacity: {
          payloadTonnes: 14,
          payloadKg: 14000,
          volumeM3: 45,
          packageCapacity: 250,
        },
        ownerBusinessId: 'biz-001',
        createdAt: '2026-10-31T08:00:00Z',
      },
      {
        id: 'OD-02-EE-9999',
        publicRef: 'VEH-02',
        bodyType: 'CLOSED_CONTAINER',
        registrationNumber: 'OD-02-EE-9999',
        verificationStatus: 'VERIFIED',
        status: 'AVAILABLE',
        categoryName: 'Multi-axle Truck',
        capacity: {
          payloadTonnes: 18,
          payloadKg: 18000,
          volumeM3: 60,
          packageCapacity: 400,
        },
        ownerBusinessId: 'biz-001',
        createdAt: '2026-10-31T08:00:00Z',
      },
    ]);

    vi.spyOn(driverService, 'checkAssignmentEligibility').mockResolvedValue([
      {
        driver: {
          id: 'Sanjay-Nayak',
          publicRef: 'DRV-01',
          fullName: 'Sanjay Nayak',
          phoneE164: '+919823044812',
          kycStatus: 'VERIFIED',
          status: 'ON_ASSIGNMENT',
          ownerBusinessId: 'biz-001',
          createdAt: '2026-10-31T08:00:00Z',
        },
        isEligible: false,
        reasons: ['Currently assigned to TR-0131'],
      },
      {
        driver: {
          id: 'drv-replacement-01',
          publicRef: 'DRV-02',
          fullName: 'Ajay Mohanty',
          phoneE164: '+919823044899',
          kycStatus: 'VERIFIED',
          status: 'AVAILABLE',
          ownerBusinessId: 'biz-001',
          createdAt: '2026-10-31T08:00:00Z',
        },
        isEligible: true,
        reasons: [],
      },
    ]);

    const safeReassignSpy = vi
      .spyOn(assignmentService, 'safeReassignTrip')
      .mockResolvedValue(
        createSuccessFeedback(
          {
            id: 'TR-2026-0131',
            publicRef: 'ASN-0131',
            tripId: 'trp-0131',
            transportRequestId: 'TR-2026-0131',
            transportRequestRef: 'TR-2026-0131',
            ownerBusinessId: 'biz-001',
            vehicleId: 'OD-02-EE-9999',
            vehicleRegistration: 'OD-02-EE-9999',
            driverId: 'drv-replacement-01',
            driverName: 'Ajay Mohanty',
            status: 'AWAITING_ACK',
            category: 'AWAITING ACK',
            assignedBy: 'user-001',
            assignedAt: new Date().toISOString(),
            acknowledgementDueAt: new Date(Date.now() + 3600000).toISOString(),
            milestoneDescription: 'Awaiting acknowledgement (Reassigned)',
            lastUpdateDisplay: 'Just now',
            createdAt: '2026-10-31T08:10:00Z',
          },
          'Reassignment confirmed',
        ),
      );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/assignments/TR-2026-0131/reassign']}>
          <Routes>
            <Route
              path="/assignments/:id/reassign"
              element={<ReassignPage />}
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('reassign-page')).toBeInTheDocument();
      expect(screen.getByTestId('reassign-vehicle-select')).toBeInTheDocument();
    });

    // Select replacement vehicle and driver
    fireEvent.change(screen.getByTestId('reassign-vehicle-select'), {
      target: { value: 'OD-02-EE-9999' },
    });
    fireEvent.change(screen.getByTestId('reassign-driver-select'), {
      target: { value: 'drv-replacement-01' },
    });

    // Reason input
    fireEvent.change(screen.getByTestId('reassign-reason-input'), {
      target: { value: 'Replacement driver assigned due to timeout' },
    });

    // Submit reassignment
    fireEvent.click(screen.getByTestId('confirm-reassign-btn'));

    await waitFor(() => {
      expect(safeReassignSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          assignmentId: 'TR-2026-0131',
          newVehicleId: 'OD-02-EE-9999',
          newDriverId: 'drv-replacement-01',
          reason: 'Replacement driver assigned due to timeout',
        }),
      );
    });
  });
  it('keeps absent metrics unknown, preserves zero and shows terminal records without assignment actions', async () => {
    vi.spyOn(assignmentService, 'getAssignmentById').mockResolvedValue({
      id: 'closed-record',
      publicRef: 'ASN-CLOSED',
      tripId: 'trip-closed',
      transportRequestId: 'request',
      transportRequestRef: 'TRQ-CLOSED',
      ownerBusinessId: 'biz-001',
      vehicleId: 'vehicle',
      vehicleRegistration: 'MH04QA2001',
      driverId: 'driver',
      driverName: 'Rohan',
      status: 'REASSIGNED',
      category: 'EXCEPTIONS',
      assignedBy: 'user-001',
      assignedAt: '',
      acknowledgementDueAt: '',
      milestoneDescription: '',
      lastUpdateDisplay: '',
      createdAt: '',
      exception: {
        id: 'exception',
        publicRef: 'EXC-CLOSED',
        tripId: 'trip-closed',
        reportedBy: 'Driver',
        category: 'WEIGHT_DISCREPANCY',
        severity: 'LOW',
        status: 'RESOLVED',
        title: 'Recorded exception',
        description: 'Historical outcome',
        responseDueAt: '',
        updates: [],
        createdAt: '',
        discrepancyMetrics: { actualWeightKg: 0, differenceWeightKg: 0 },
      },
    });
    vi.spyOn(assignmentService, 'getLoadEvents').mockResolvedValue([
      {
        id: 'missing-reference',
        tripId: 'trip-closed',
        consignmentId: 'cargo',
        driverId: 'driver',
        kind: 'LOAD',
        actualWeightKg: 1020,
        status: 'MATCHED',
        createdAt: '',
      },
    ]);
    vi.spyOn(assignmentService, 'getTripIncidents').mockResolvedValue([]);
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/assignments/closed-record']}>
          <Routes>
            <Route path="/assignments/:id" element={<AssignmentDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );
    await screen.findByRole('heading', { name: 'ASN-CLOSED' });
    expect(
      screen.getByRole('navigation', { name: 'Assignment sections' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Route and current progress' }),
    ).toHaveAttribute('href', '#assignment-route');
    expect(
      screen.queryByTestId('cancel-assignment-btn'),
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId('reassign-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('ack-timer-display')).toHaveTextContent(
      'Not recorded',
    );
    const exception = within(screen.getByTestId('exception-banner'));
    expect(exception.getByText('Not recorded')).toBeInTheDocument();
    expect(
      screen.getByTestId('exception-banner').textContent?.match(/0 t/g),
    ).toHaveLength(2);
    expect(
      screen.queryByRole('link', { name: 'Reassign' }),
    ).not.toBeInTheDocument();
    const load = within(
      await screen.findByTestId('load-event-item-missing-reference'),
    );
    expect(load.getAllByText('Not recorded')).toHaveLength(2);
    expect(load.getByText('1.02 t')).toBeInTheDocument();
    expect(screen.queryByText('KYC Verified')).not.toBeInTheDocument();
  });
});
