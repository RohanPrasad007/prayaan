import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { readyFleetFixture } from './fixtures/fleet-identity';
import { STORAGE_KEYS } from '@/data';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { localStore } from '@/data';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { httpClient } from '@/api/client/httpClient';
import {
  apiAssignmentRepository,
  ApiAssignmentRepository,
} from '@/api/repositories/apiAssignment.repository';
import { apiTripRepository } from '@/api/repositories/apiTrip.repository';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { assignmentService } from '@/services/assignment.service';
import { transportRequestService } from '@/services/transportRequest.service';
import { vehicleService } from '@/services/vehicle.service';
import { driverService } from '@/services/driver.service';
import { AssignDriverPage } from '@/app/(portal)/transport-requests/[id]/assign-driver/view';
import { AuthProvider } from '@/context/AuthContext';
import { ApiError } from '@/api/client/apiError';
import { ValidationError } from '@/repositories/errors';
import { createSuccessFeedback } from '@/services/operationFeedback';

const fixtureGate = (kind: string, index = 0) => ({
  city: 'Jaipur',
  address: `${kind} warehouse gate ${index}`,
  locationName: `${kind} gate ${index}`,
  latitude: 26.9 + index / 100,
  longitude: 75.8 + (kind === 'drop' ? 0.2 : 0),
  sourceLocationId: `${kind}-${index}`,
  sourceLocationVersion: 2,
  confirmationStatus: 'USER_CONFIRMED',
});
const pooledPlan = (ids: string[]) => ({
  stops: [
    ...ids.map((_, i) => ({
      kind: 'PICKUP' as const,
      address: fixtureGate('pickup', i),
    })),
    ...ids.map((_, i) => ({
      kind: 'DROP' as const,
      address: fixtureGate('drop', i),
    })),
  ],
  legs: [
    ...ids.slice(1).map((_, i) => ({ consignmentIds: ids.slice(0, i + 1) })),
    { consignmentIds: ids },
    ...ids.slice(1).map((_, i) => ({ consignmentIds: ids.slice(i + 1) })),
  ],
});

describe('Step 6: Transport Requests & Multi-Consignment Dispatch Flow API Integration', () => {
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
    vi.spyOn(httpClient, 'get').mockImplementation(async (path: string) => {
      if (path.endsWith('/capacity-hold'))
        return {
          requestId: path.split('/').slice(-2)[0],
          businessId: '550e8400-e29b-41d4-a716-446655440000',
          cargoVersion: 1,
          packingVersion: 1,
          hold: null,
        };
      if (path.endsWith('/dispatch-state'))
        return {
          requestId: decodeURIComponent(path.split('/').slice(-2)[0]!),
          businessId: validUuid,
          mode: 'NEW',
          reason: null,
          assignmentId: null,
          trip: null,
        };
      const writes = vi.mocked(httpClient.post).mock;
      let primary = 'cns-01';
      const pooled: string[] = [];
      for (let i = 0; i < (writes?.calls.length || 0); i++) {
        const [url] = writes.calls[i];
        let result: any;
        try {
          result = await writes.results[i]?.value;
        } catch {
          continue;
        }
        if (url === '/api/v1/trips')
          primary = result?.consignments?.[0]?.id || 'cns-01';
        if (url.includes('/consignments') && result?.id) pooled.push(result.id);
      }
      if (path.includes('/transport-requests/')) {
        const requestId = decodeURIComponent(path.split('/').slice(-1)[0]!);
        return {
          consignment_id: ['TR-2026-0142', 'TR-01'].includes(requestId)
            ? primary
            : `cns-${requestId}`,
        };
      }
      return {
        id: path.split('/').slice(-1)[0],
        owner_business_id: validUuid,
        status: 'PLANNED',
        version: 1,
        consignments: [primary, ...pooled].map((id, index) => ({
          id,
          origin: fixtureGate('pickup', index),
          destination: fixtureGate('drop', index),
        })),
        stops: [],
        legs: [],
      };
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  // Export verification
  it('exports apiTripRepository pointing to apiAssignmentRepository singleton', () => {
    expect(apiTripRepository).toBe(apiAssignmentRepository);
  });

  // 1: Trip creation request payload and idempotency key
  it('1. sends exact payload { requestId, plannedStartAt, plannedEndAt } and trip idempotency key for trip creation', async () => {
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValueOnce({
      id: 'trp-uuid-101',
      requestId: 'TR-2026-0142',
      plannedStartAt: '2026-11-01T10:00:00.000Z',
      plannedEndAt: '2026-11-02T10:00:00.000Z',
    });

    const res = await apiAssignmentRepository.createTrip({
      requestId: 'TR-2026-0142',
      plannedStartAt: '2026-11-01T10:00:00.000Z',
      plannedEndAt: '2026-11-02T10:00:00.000Z',
    });

    expect(postSpy).toHaveBeenCalledWith(
      '/api/v1/trips',
      {
        requestId: 'TR-2026-0142',
        fleetBusinessId: '550e8400-e29b-41d4-a716-446655440000',
        plannedStartAt: '2026-11-01T10:00:00.000Z',
        plannedEndAt: '2026-11-02T10:00:00.000Z',
      },
      expect.objectContaining({
        idempotencyKey: expect.stringMatching(/^trip-[a-z0-9-]+$/),
      }),
    );
    expect(res.id).toBe('trp-uuid-101');
  });

  // 2: Planned start and end time validation
  it('2. validates required fields for trip creation and throws ValidationError if missing', async () => {
    await expect(
      apiAssignmentRepository.createTrip({
        requestId: '',
        plannedStartAt: '2026-11-01T10:00:00.000Z',
        plannedEndAt: '2026-11-02T10:00:00.000Z',
      }),
    ).rejects.toThrow(ValidationError);

    await expect(
      apiAssignmentRepository.createTrip({
        requestId: 'TR-0142',
        plannedStartAt: '',
        plannedEndAt: '2026-11-02T10:00:00.000Z',
      }),
    ).rejects.toThrow(ValidationError);

    await expect(
      apiAssignmentRepository.createTrip({
        requestId: 'TR-0142',
        plannedStartAt: '2026-11-01T10:00:00.000Z',
        plannedEndAt: '',
      }),
    ).rejects.toThrow(ValidationError);
  });

  // 3: Adding consignment to trip
  it('3. adds consignment to trip with POST /api/v1/trips/:tripId/consignments and cns idempotency key', async () => {
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValueOnce({
      id: 'cns-uuid-201',
      tripId: 'trp-uuid-101',
      requestId: 'TR-2026-0143',
    });

    const repo = new ApiAssignmentRepository();
    const res = await repo.addConsignment('trp-uuid-101', 'TR-2026-0143');

    expect(postSpy).toHaveBeenCalledWith(
      '/api/v1/trips/trp-uuid-101/consignments',
      { requestId: 'TR-2026-0143' },
      expect.objectContaining({
        idempotencyKey: expect.stringMatching(/^cns-[a-z0-9-]+$/),
      }),
    );
    expect(res.id).toBe('cns-uuid-201');
  });

  // 4: Optional pooling with multiple consignments
  it('4. handles optional pooling by adding multiple secondary consignments during dispatch', async () => {
    const calls: { url: string; body: any }[] = [];
    vi.spyOn(httpClient, 'post').mockImplementation(
      async (url: string, body: any) => {
        calls.push({ url, body });
        if (url === '/api/v1/trips') {
          return { id: 'trp-pool-01', consignments: [{ id: 'cns-main' }] };
        }
        if (url.includes('/consignments')) {
          return { id: `cns-${body.requestId}`, tripId: 'trp-pool-01' };
        }
        if (url.includes('/route/road')) {
          return { id: 'route-pool-01', distanceM: 350000 };
        }
        if (url.includes('/assign')) {
          return {
            id: 'asg-pool-01',
            trip_id: 'trp-pool-01',
            vehicle_id: 'veh-01',
            driver_id: 'drv-01',
            status: 'AWAITING_ACK',
            category: 'AWAITING ACK',
          };
        }
        return {};
      },
    );

    const repo = new ApiAssignmentRepository();
    const assignment = await repo.assignVehicleAndDriver({
      operatorReviewConfirmed: true,
      operatorReviewNote: 'Reviewed physical cargo fit and truck road access.',
      transportRequestId: 'TR-2026-0142',
      vehicleId: 'veh-01',
      driverId: 'drv-01',
      poolingRequestIds: ['TR-2026-0143', 'TR-2026-0144'],
      ...pooledPlan(['cns-main', 'cns-TR-2026-0143', 'cns-TR-2026-0144']),
    });

    const consignmentCalls = calls.filter((c) =>
      c.url.includes('/consignments'),
    );
    expect(consignmentCalls).toHaveLength(2);
    expect(consignmentCalls[0].body).toEqual({ requestId: 'TR-2026-0143' });
    expect(consignmentCalls[1].body).toEqual({ requestId: 'TR-2026-0144' });
    expect(assignment).toBeDefined();
    expect(assignment.tripId).toBe('trp-pool-01');
  });

  it('does not submit a request ID as route cargo when the trip cargo read is empty', async () => {
    vi.spyOn(httpClient, 'get').mockImplementation(async (path: string) =>
      path.endsWith('/dispatch-state')
        ? {
            requestId: 'request-id',
            businessId: '550e8400-e29b-41d4-a716-446655440000',
            mode: 'NEW',
            reason: null,
            assignmentId: null,
            trip: null,
          }
        : {
            id: 'trip-without-cargo',
            owner_business_id: '550e8400-e29b-41d4-a716-446655440000',
            status: 'PLANNED',
            consignments: [],
          },
    );
    const post = vi
      .spyOn(httpClient, 'post')
      .mockImplementation(async (url: string) => {
        if (url === '/api/v1/trips') return { id: 'trip-without-cargo' };
        throw new Error(`Unexpected write: ${url}`);
      });
    await expect(
      new ApiAssignmentRepository().assignVehicleAndDriver({
        operatorReviewConfirmed: true,
        transportRequestId: 'request-id',
        vehicleId: 'vehicle-id',
        driverId: 'driver-id',
      }),
    ).rejects.toThrow('Trip cargo could not be loaded');
    expect(post).toHaveBeenCalledTimes(1);
  });

  // 5: Duplicate consignment prevention
  it('5. prevents adding duplicate consignments to the same trip', async () => {
    vi.spyOn(httpClient, 'post').mockResolvedValue({ success: true });

    const repo = new ApiAssignmentRepository();
    await repo.addConsignment('trp-dup-test', 'TR-DUPLICATE');

    // Attempting to add the same consignment to the same trip should throw
    await expect(
      repo.addConsignment('trp-dup-test', 'TR-DUPLICATE'),
    ).rejects.toThrow(/already been added/);
  });

  // 6: Demo route generation with exact payload
  it('6. commits provider routing without accepting a client rate card or leg distance', async () => {
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValueOnce({
      id: 'route-uuid-301',
      tripId: 'trp-uuid-101',
      distanceM: 280000,
      tollsMinor: 42000,
      stops: [
        { kind: 'PICKUP', address: 'Delhi Mandi' },
        { kind: 'DROP', address: 'Jaipur Mandi' },
      ],
      legs: [{ distanceM: 280000, tollsMinor: 42000, consignmentIds: [] }],
    });

    const res = await apiAssignmentRepository.planRoadRoute('trp-uuid-101', {
      vehicleId: 'veh-uuid-01',
      operatorReviewConfirmed: true,
      operatorReviewNote: 'Reviewed physical cargo fit and truck road access.',
      stops: [
        { kind: 'PICKUP', address: 'Delhi Mandi' },
        { kind: 'DROP', address: 'Jaipur Mandi' },
      ],
      legs: [{ distanceM: 280000, tollsMinor: 42000, consignmentIds: [] }],
    });

    expect(postSpy).toHaveBeenCalledWith(
      '/api/v1/trips/trp-uuid-101/route/road',
      expect.objectContaining({
        vehicleId: 'veh-uuid-01',
        expectedTripVersion: 1,
        operatorReviewConfirmed: true,
        legs: [{ consignmentIds: [] }],
        cargoFitReview: {
          confirmed: true,
          note: 'Reviewed physical cargo fit and truck road access.',
        },
      }),
      { idempotencyKey: expect.stringMatching(/^road_route-.+/) },
    );
    expect(postSpy.mock.calls[0][1]).not.toHaveProperty('rateCardId');
    expect(res.distanceM).toBe(280000);
    expect(res.tollsMinor).toBe(42000);
  });

  // 7: Parsing actual route responses
  it('7. parses route planning response correctly', async () => {
    vi.spyOn(httpClient, 'post').mockResolvedValueOnce({
      id: 'route-res-01',
      distanceM: 320000,
      tollsMinor: 48000,
      legs: [
        { distanceM: 320000, tollsMinor: 48000, consignmentIds: ['cns-1'] },
      ],
    });

    const res = await apiAssignmentRepository.planRoadRoute('trp-100', {
      operatorReviewConfirmed: true,
      operatorReviewNote: 'Reviewed physical cargo fit and truck road access.',
      vehicleId: 'OD-02-AB-4471',
    });

    expect(res.distanceM).toBe(320000);
    expect(res.tollsMinor).toBe(48000);
    expect(res.legs).toHaveLength(1);
  });

  // 8: Driver & vehicle assignment payload and idempotency key
  it('8. assigns driver and vehicle with exact body { driverId, vehicleId } and asg idempotency key', async () => {
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValueOnce({
      id: 'asg-uuid-401',
      public_ref: 'ASN-0142',
      trip_id: 'trp-uuid-101',
      driver_id: 'drv-uuid-01',
      driver_name: 'Narayan Jena',
      vehicle_id: 'veh-uuid-01',
      vehicle_registration: 'OD-02-AB-4471',
      status: 'AWAITING_ACK',
    });

    const res = await apiAssignmentRepository.assignDriverAndVehicle(
      'trp-uuid-101',
      {
        driverId: 'drv-uuid-01',
        vehicleId: 'veh-uuid-01',
      },
    );

    expect(postSpy).toHaveBeenCalledWith(
      '/api/v1/trips/trp-uuid-101/assign',
      {
        driverId: 'drv-uuid-01',
        vehicleId: 'veh-uuid-01',
      },
      expect.objectContaining({
        idempotencyKey: expect.stringMatching(/^asg-[a-z0-9-]+$/),
      }),
    );
    expect(res.id).toBe('asg-uuid-401');
    expect(res.vehicleRegistration).toBe('OD-02-AB-4471');
    expect(res.driverName).toBe('Narayan Jena');
  });

  // 9: Full 4-step dispatch workflow sequence and ordering
  it('9. executes complete 4-step dispatch workflow sequence in strict order', async () => {
    const executionOrder: string[] = [];

    vi.spyOn(httpClient, 'post').mockImplementation(async (url: string) => {
      if (url === '/api/v1/trips') {
        executionOrder.push('1:CREATE_TRIP');
        return { id: 'trp-seq-01', consignments: [{ id: 'cns-01' }] };
      }
      if (url.includes('/consignments')) {
        executionOrder.push('2:POOL_CONSIGNMENT');
        return { id: 'cns-TR-2026-0143' };
      }
      if (url.includes('/route/road')) {
        executionOrder.push('3:PLAN_ROUTE');
        return { id: 'route-01' };
      }
      if (url.includes('/assign')) {
        executionOrder.push('4:ASSIGN_DRIVER_VEHICLE');
        return {
          id: 'asg-seq-01',
          trip_id: 'trp-seq-01',
          status: 'AWAITING_ACK',
        };
      }
      return {};
    });

    const repo = new ApiAssignmentRepository();
    await repo.assignVehicleAndDriver({
      operatorReviewConfirmed: true,
      operatorReviewNote: 'Reviewed physical cargo fit and truck road access.',
      transportRequestId: 'TR-2026-0142',
      vehicleId: 'veh-01',
      driverId: 'drv-01',
      poolingRequestIds: ['TR-2026-0143'],
      ...pooledPlan(['cns-01', 'cns-TR-2026-0143']),
    });

    expect(executionOrder).toEqual([
      '1:CREATE_TRIP',
      '2:POOL_CONSIGNMENT',
      '3:PLAN_ROUTE',
      '4:ASSIGN_DRIVER_VEHICLE',
    ]);
  });

  // 10: Idempotency behavior and double-click prevention
  it('10. uses distinct idempotency keys across requests', async () => {
    const keys: string[] = [];
    vi.spyOn(httpClient, 'post').mockImplementation(
      async (_url: string, _body: any, options: any) => {
        if (options?.idempotencyKey) {
          keys.push(options.idempotencyKey);
        }
        return { id: 'dummy-id', trip_id: 'trp-1' };
      },
    );

    const repo = new ApiAssignmentRepository();
    await repo.createTrip({
      requestId: 'TR-01',
      plannedStartAt: '2026-11-01T10:00:00Z',
      plannedEndAt: '2026-11-02T10:00:00Z',
    });
    await repo.createTrip({
      requestId: 'TR-02',
      plannedStartAt: '2026-11-01T10:00:00Z',
      plannedEndAt: '2026-11-02T10:00:00Z',
    });

    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBe(keys[1]);
  });

  // 11: Partial failure handling at each stage
  it('11. attributes partial failures accurately across stages (Trip, Consignment, Route, Assignment)', async () => {
    const repo = new ApiAssignmentRepository();

    // Stage 1 Failure (Trip creation fails)
    vi.spyOn(httpClient, 'post').mockRejectedValueOnce(
      new Error('Database lock error'),
    );
    await expect(
      repo.assignVehicleAndDriver({
        operatorReviewConfirmed: true,
        operatorReviewNote:
          'Reviewed physical cargo fit and truck road access.',
        transportRequestId: 'TR-01',
        vehicleId: 'veh-01',
        driverId: 'drv-01',
      }),
    ).rejects.toThrow(/Database lock error/);

    // Stage 2 Failure (Consignment pooling fails)
    vi.spyOn(httpClient, 'post').mockImplementation(async (url: string) => {
      if (url === '/api/v1/trips') return { id: 'trp-test-02' };
      if (url.includes('/consignments'))
        throw new Error('Consignment conflict');
      return {};
    });
    await expect(
      repo.assignVehicleAndDriver({
        operatorReviewConfirmed: true,
        operatorReviewNote:
          'Reviewed physical cargo fit and truck road access.',
        transportRequestId: 'TR-01',
        vehicleId: 'veh-01',
        driverId: 'drv-01',
        poolingRequestIds: ['TR-02'],
      }),
    ).rejects.toThrow(/Consignment pooling failed for TR-02:/);

    // Stage 3 Failure (Route planning fails)
    vi.spyOn(httpClient, 'post').mockImplementation(async (url: string) => {
      if (url === '/api/v1/trips') return { id: 'trp-test-03' };
      if (url.includes('/route/road')) throw new Error('Invalid rate card');
      return {};
    });
    await expect(
      repo.assignVehicleAndDriver({
        operatorReviewConfirmed: true,
        operatorReviewNote:
          'Reviewed physical cargo fit and truck road access.',
        transportRequestId: 'TR-01',
        vehicleId: 'veh-01',
        driverId: 'drv-01',
      }),
    ).rejects.toThrow(/Route planning failed:/);

    // Stage 4 Failure (Driver assignment fails)
    vi.spyOn(httpClient, 'post').mockImplementation(async (url: string) => {
      if (url === '/api/v1/trips') return { id: 'trp-test-04' };
      if (url.includes('/route/road')) return { id: 'route-ok' };
      if (url.includes('/assign')) throw new Error('Driver on duty elsewhere');
      return {};
    });
    await expect(
      repo.assignVehicleAndDriver({
        operatorReviewConfirmed: true,
        operatorReviewNote:
          'Reviewed physical cargo fit and truck road access.',
        transportRequestId: 'TR-01',
        vehicleId: 'veh-01',
        driverId: 'drv-01',
      }),
    ).rejects.toThrow(/Driver and vehicle assignment failed:/);
  });

  // 12: API error handling without mock fallback
  it('12. surfaces backend ApiError directly without silent mock fallback', async () => {
    vi.spyOn(httpClient, 'post').mockRejectedValueOnce(
      new ApiError({ message: 'Trip endpoint 500 error', status: 500 }),
    );

    await expect(
      apiAssignmentRepository.createTrip({
        requestId: 'TR-0142',
        plannedStartAt: '2026-11-01T10:00:00Z',
        plannedEndAt: '2026-11-02T10:00:00Z',
      }),
    ).rejects.toThrow(ApiError);
  });

  // 14: UI loading, schedule, pooling, and success states in AssignDriverPage
  it('14. renders AssignDriverPage, handles dispatch schedule inputs, pooling selection, and displays confirmation', async () => {
    vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue({
      id: 'TR-2026-0142',
      consignmentId: 'cns-01',
      origin: fixtureGate('pickup'),
      destination: fixtureGate('drop'),
      publicRef: 'TR-2026-0142',
      displayRef: 'TR-0142',
      cargo: { type: 'General', weightTonnes: 10, volumeM3: 20 },
      status: 'PENDING_DISPATCH',
    } as any);

    vi.spyOn(vehicleService, 'getVehicleById').mockResolvedValue({
      id: 'OD-02-AB-4471',
      registrationNumber: 'OD-02-AB-4471',
      status: 'AVAILABLE',
      verificationStatus: 'VERIFIED',
      capacity: { payloadTonnes: 20, volumeM3: 40 },
    } as any);

    vi.spyOn(driverService, 'checkAssignmentEligibility').mockResolvedValue([
      {
        driver: {
          id: 'Ramesh-Behera',
          fullName: 'Ramesh Behera',
          status: 'AVAILABLE',
          kycStatus: 'VERIFIED',
          associatedVehicleRegistration: 'OD-02-AB-4471',
        } as any,
        isEligible: true,
        isDesignated: true,
        reasons: [],
      },
      {
        driver: {
          id: 'busy-driver',
          fullName: 'Busy Driver',
          activeAssignmentId: 'existing-assignment',
        } as any,
        isEligible: false,
        reasons: ['Active assignment overlaps current trip'],
      },
    ]);

    vi.spyOn(transportRequestService, 'listRequests').mockResolvedValue([
      {
        id: 'TR-2026-0143',
        consignmentId: 'cns-pool',
        origin: fixtureGate('pickup', 1),
        destination: fixtureGate('drop', 1),
        publicRef: 'TR-2026-0143',
        displayRef: 'TR-0143',
        status: 'PENDING_DISPATCH',
      } as any,
    ]);

    vi.spyOn(assignmentService, 'safeCreateAssignment').mockResolvedValueOnce(
      createSuccessFeedback(
        {
          id: 'asg-ui-01',
          publicRef: 'ASN-0142',
          tripId: 'trp-ui-01',
          transportRequestId: 'TR-2026-0142',
          transportRequestRef: 'TR-2026-0142',
          vehicleRegistration: 'OD-02-AB-4471',
          driverName: 'Ramesh Behera',
          status: 'AWAITING_ACK',
          category: 'AWAITING ACK',
        } as any,
        'Assignment created successfully',
      ),
    );

    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <AuthProvider>
          <MemoryRouter
            initialEntries={[
              '/requests/TR-2026-0142/assign?vehicleId=OD-02-AB-4471',
            ]}
          >
            <Routes>
              <Route
                path="/requests/:id/assign"
                element={<AssignDriverPage />}
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    // Wait for driver selection to load
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: '2. Review schedule' }),
      ).toBeInTheDocument();
    });

    const steps = screen.getByRole('navigation', {
      name: 'Dispatch review steps',
    });
    expect(steps.querySelectorAll('a')).toHaveLength(4);
    expect(
      screen.getByRole('link', { name: '3. Booked stops and cargo fit' }),
    ).toHaveAttribute('href', '#dispatch-fit');
    expect(
      screen.getByRole('heading', { name: '4. Confirm dispatch' }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Review note (optional)').closest('section'),
    ).toHaveAttribute('id', 'dispatch-fit');

    const unavailable = screen.getByTestId('driver-ineligible-busy-driver');
    expect(unavailable).not.toBeVisible();
    fireEvent.click(screen.getByText(/INELIGIBLE DRIVERS/));
    expect(unavailable).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Review current assignment' }),
    ).toHaveAttribute('href', '/assignments/existing-assignment');
    expect(
      screen.getByRole('link', { name: 'Review driver details' }),
    ).toHaveAttribute('href', '/drivers/busy-driver');

    // Schedule summary remains visible; editor is optional.
    expect(screen.getByTestId('planned-start-input')).not.toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Edit schedule' }));
    // Check dispatch schedule inputs exist
    expect(screen.getByTestId('planned-start-input')).toBeInTheDocument();
    expect(screen.getByTestId('planned-end-input')).toBeInTheDocument();

    // Check optional multi-consignment pooling checkbox
    const poolingCheckbox = screen.getByTestId('enable-pooling-checkbox');
    expect(poolingCheckbox).toBeInTheDocument();
    expect(poolingCheckbox).not.toBeChecked();

    // Toggle pooling
    fireEvent.click(poolingCheckbox);
    expect(poolingCheckbox).toBeChecked();

    // Find and click Confirm & Dispatch button
    fireEvent.change(screen.getByLabelText('Review note (optional)'), {
      target: { value: 'Reviewed physical cargo fit and truck road access.' },
    });
    const confirmButton = screen.getByTestId('confirm-assignment-btn');
    expect(confirmButton).toBeDisabled();
    expect(
      screen.getByText(/Choose a second request to pool/),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByTestId('pooling-request-select'), {
      target: { value: 'TR-2026-0143' },
    });
    fireEvent.click(screen.getByLabelText(/I reviewed every pickup/));
    fireEvent.click(
      screen.getByLabelText(
        'I confirm truck road access and physical cargo fit',
      ),
    );
    await waitFor(() => expect(confirmButton).toBeEnabled());
    expect(screen.getByTestId('driver-option-Ramesh-Behera')).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    fireEvent.change(screen.getByTestId('planned-start-input'), {
      target: { value: '2026-12-02T18:00' },
    });
    fireEvent.change(screen.getByTestId('planned-end-input'), {
      target: { value: '2026-12-02T17:00' },
    });
    fireEvent.click(confirmButton);
    expect(
      await screen.findByText('Delivery must be after departure.'),
    ).toBeInTheDocument();
    expect(assignmentService.safeCreateAssignment).not.toHaveBeenCalled();

    fireEvent.change(screen.getByTestId('planned-end-input'), {
      target: { value: '2026-12-03T17:00' },
    });

    fireEvent.click(confirmButton);

    fireEvent.click(confirmButton);
    // Verify successful confirmation view appears
    await waitFor(() => {
      expect(
        screen.getByTestId('assignment-success-state'),
      ).toBeInTheDocument();
      expect(screen.getByText(/ASSIGNMENT CREATED/i)).toBeInTheDocument();
      expect(assignmentService.safeCreateAssignment).toHaveBeenCalledTimes(1);
      expect(screen.getAllByText(/ASN-0142/i).length).toBeGreaterThan(0);
    });
  });

  it('15. keeps single-driver assignment usable when pooling list returns 503 and exposes pooling retry', async () => {
    vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue({
      id: 'TR-2026-0142',
      consignmentId: 'cns-01',
      publicRef: 'TRQ-0142',
      displayRef: 'TRQ-0142',
      status: 'ACCEPTED',
      origin: {
        ...fixtureGate('pickup'),
        locationName: 'Cuttack',
        address: 'Yard A',
        windowStart: '2026-12-02T09:00:00Z',
      },
      destination: {
        ...fixtureGate('drop'),
        locationName: 'Bhubaneswar',
        address: 'Hub B',
        windowEnd: '2026-12-03T18:00:00Z',
      },
    } as any);

    vi.spyOn(vehicleService, 'getVehicleById').mockResolvedValue({
      id: 'OD-02-AB-4471',
      registrationNumber: 'OD-02-AB-4471',
      status: 'AVAILABLE',
      vehicleClassName: '14ft Eicher',
      bodyType: 'CLOSED_CONTAINER',
      payloadTonnes: 3.5,
      usableVolumeM3: 18,
    } as any);

    vi.spyOn(driverService, 'checkAssignmentEligibility').mockResolvedValue([
      {
        driver: {
          id: 'Ramesh-Behera',
          fullName: 'Ramesh Behera',
          kycStatus: 'VERIFIED',
          status: 'AVAILABLE',
        },
        isEligible: true,
        isDesignated: true,
        reasons: [],
      } as any,
    ]);

    const listSpy = vi
      .spyOn(transportRequestService, 'listRequests')
      .mockRejectedValueOnce(
        Object.assign(new Error('Service Unavailable'), { status: 503 }),
      )
      .mockResolvedValueOnce([
        {
          id: 'TR-2026-0143',
          publicRef: 'TRQ-0143',
          status: 'ACCEPTED',
          origin: { locationName: 'Cuttack' },
          destination: { locationName: 'Rourkela' },
        } as any,
      ]);

    vi.spyOn(assignmentService, 'safeCreateAssignment').mockResolvedValue(
      createSuccessFeedback(
        {
          id: 'ASN-0142',
          publicRef: 'ASN-0142',
          tripId: 'trp-ui-01',
          transportRequestId: 'TR-2026-0142',
          transportRequestRef: 'TR-2026-0142',
          vehicleRegistration: 'OD-02-AB-4471',
          driverName: 'Ramesh Behera',
          status: 'AWAITING_ACK',
          category: 'AWAITING ACK',
        } as any,
        'Assignment created successfully',
      ),
    );

    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <AuthProvider>
          <MemoryRouter
            initialEntries={[
              '/requests/TR-2026-0142/assign?vehicleId=OD-02-AB-4471',
            ]}
          >
            <Routes>
              <Route
                path="/requests/:id/assign"
                element={<AssignDriverPage />}
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.queryByTestId('drivers-loading')).not.toBeInTheDocument();
      expect(screen.getByTestId('pooling-load-error')).toBeInTheDocument();
    });
    expect(screen.getByTestId('retry-pooling-btn')).toBeInTheDocument();

    // Retry pooling recovers optional pooling list
    fireEvent.click(screen.getByTestId('retry-pooling-btn'));
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledTimes(2);
      expect(screen.getByTestId('enable-pooling-checkbox')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/I reviewed every pickup/));
    // Single-driver assignment remains usable with explicit consent and an empty note.
    fireEvent.click(screen.getByRole('button', { name: 'Edit schedule' }));
    fireEvent.click(screen.getByTestId('confirm-assignment-btn'));
    expect(
      await screen.findByText(
        'Confirm truck road access and physical cargo fit.',
      ),
    ).toBeInTheDocument();
    expect(assignmentService.safeCreateAssignment).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByLabelText(
        'I confirm truck road access and physical cargo fit',
      ),
    );
    fireEvent.change(screen.getByTestId('planned-start-input'), {
      target: { value: '2026-12-02T17:00' },
    });
    fireEvent.change(screen.getByTestId('planned-end-input'), {
      target: { value: '2026-12-03T17:00' },
    });
    expect(screen.getByLabelText('Review note (optional)')).toHaveValue('');
    fireEvent.click(screen.getByTestId('confirm-assignment-btn'));

    await waitFor(() => {
      expect(
        screen.getByTestId('assignment-success-state'),
      ).toBeInTheDocument();
    });
  });

  it('16. ends loading and surfaces retryable error when a required read fails', async () => {
    vi.spyOn(transportRequestService, 'getRequestById')
      .mockRejectedValueOnce(
        Object.assign(new Error('Upstream timeout'), { status: 503 }),
      )
      .mockResolvedValueOnce({
        id: 'TR-2026-0142',
        publicRef: 'TRQ-0142',
        status: 'ACCEPTED',
        origin: { locationName: 'Cuttack' },
        destination: { locationName: 'Bhubaneswar' },
      } as any);

    vi.spyOn(vehicleService, 'getVehicleById').mockResolvedValue({
      id: 'OD-02-AB-4471',
      registrationNumber: 'OD-02-AB-4471',
      status: 'AVAILABLE',
      vehicleClassName: '14ft Eicher',
      bodyType: 'CLOSED_CONTAINER',
      payloadTonnes: 3.5,
      usableVolumeM3: 18,
    } as any);

    vi.spyOn(driverService, 'checkAssignmentEligibility').mockResolvedValue([]);
    vi.spyOn(transportRequestService, 'listRequests').mockResolvedValue([]);

    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <AuthProvider>
          <MemoryRouter
            initialEntries={[
              '/requests/TR-2026-0142/assign?vehicleId=OD-02-AB-4471',
            ]}
          >
            <Routes>
              <Route
                path="/requests/:id/assign"
                element={<AssignDriverPage />}
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.queryByTestId('drivers-loading')).not.toBeInTheDocument();
      expect(
        screen.getByText('Could not load assignment details'),
      ).toBeInTheDocument();
      expect(screen.getByText('Upstream timeout')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: '2. Review schedule' }),
      ).toBeInTheDocument();
    });
  });
});
