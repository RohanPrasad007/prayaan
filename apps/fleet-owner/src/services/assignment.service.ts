import { BRAND_CONFIG } from '@/config/brand';
import type {
  RouteStopPayload,
  RouteLegPayload,
} from '@/api/repositories/apiAssignment.repository';
import {
  assignmentRepository,
  AssignmentRepository,
  vehicleRepository,
  driverRepository,
  transportRequestRepository,
  ownerRepository,
} from '@/repositories';
import {
  DriverAssignment,
  AssignmentCategory,
  MilestoneKind,
  LoadEvent,
  TripIncident,
} from '@/models';
import {
  OperationFeedback,
  createErrorFeedback,
  executeSafeOperation,
} from './operationFeedback';

export interface AssignmentSummary {
  total: number;
  awaitingAck: number;
  exceptions: number;
  active: number;
  completed: number;
}

/**
 * Driver Assignment & Trip Dispatch Service (PRD 0.16 & Version 4)
 *
 * Responsibilities:
 * - Queries and categorizes driver assignments (Awaiting Ack, Exceptions, Active, Completed).
 * - Enforces vehicle eligibility, driver eligibility, and overlap conflict detection (PRD 4.1â€“4.6).
 * - Creates server-backed assignments with the recorded acknowledgement deadline (PRD 4.8 & 4.12).
 * - Handles trip mobile acknowledgements and recorded milestone progression (PRD 4.13 & 4.14).
 * - Manages trip reassignments with driver/vehicle replacement and justification logs (PRD 4.16 & 4.17).
 * - Computes dispatch operational metrics and acknowledgement attention cues.
 */
export class AssignmentService {
  constructor(private repo: AssignmentRepository = assignmentRepository) {}

  /**
   * Retrieves all trip assignments, optionally filtered by category and current workspace (PRD 1.7).
   */
  async listAssignments(
    category?: AssignmentCategory | 'ALL',
  ): Promise<DriverAssignment[]> {
    const currentWorkspaceId = ownerRepository.getCurrentWorkspaceId();
    let items = await this.repo.getAll();
    items = items.filter(
      (a) => !a.ownerBusinessId || a.ownerBusinessId === currentWorkspaceId,
    );

    if (category && category !== 'ALL') {
      return items.filter((a) => a.category === category);
    }

    return items;
  }

  /**
   * Retrieves an assignment by trip or assignment ID.
   */
  async getAssignmentById(id: string): Promise<DriverAssignment | null> {
    return this.repo.getById(id);
  }

  /**
   * Evaluates if a vehicle or driver has any active conflicting assignments (PRD 4.6).
   */
  async checkConflicts(
    vehicleIdOrReg: string,
    driverId: string,
    excludeAssignmentId?: string,
  ): Promise<{
    hasConflict: boolean;
    vehicleConflict?: string;
    driverConflict?: string;
  }> {
    const [vConflict, dConflict] = await Promise.all([
      this.repo.isVehicleConflicted(vehicleIdOrReg, excludeAssignmentId),
      this.repo.isDriverConflicted(driverId, excludeAssignmentId),
    ]);

    return {
      hasConflict: vConflict.conflicted || dConflict.conflicted,
      vehicleConflict: vConflict.conflictReason,
      driverConflict: dConflict.conflictReason,
    };
  }

  /**
   * Creates a new trip assignment from an accepted transport request (PRD 4.8).
   * Rechecks eligibility and conflicts to guarantee integrity.
   */
  async safeCreateAssignment(params: {
    transportRequestId: string;
    vehicleId: string;
    driverId: string;
    plannedStartAt?: string;
    plannedEndAt?: string;
    resumeTripId?: string;
    expectedTripVersion?: number;
    capacityHoldId?: string;
    poolingRequestIds?: string[];
    operatorReviewNote?: string;
    operatorReviewConfirmed?: boolean;
    stops?: RouteStopPayload[];
    legs?: RouteLegPayload[];
  }): Promise<OperationFeedback<DriverAssignment>> {
    const fieldErrors: Record<string, string> = {};
    if (params.operatorReviewConfirmed !== true)
      fieldErrors.operatorReviewConfirmed =
        'Confirm truck road access and physical cargo fit.';

    if (!params.transportRequestId) {
      fieldErrors.transportRequestId =
        'Transport request identifier is required.';
    }
    if (!params.vehicleId) {
      fieldErrors.vehicleId = 'Vehicle must be selected.';
    }
    if (!params.driverId) {
      fieldErrors.driverId = 'Driver must be selected.';
    }

    if (Object.keys(fieldErrors).length > 0) {
      return createErrorFeedback(
        'Please provide all required assignment selections.',
        {
          code: 'VALIDATION_ERROR',
          fieldErrors,
        },
      );
    }

    // 1. Verify transport request exists
    const request = await transportRequestRepository.getById(
      params.transportRequestId,
    );
    if (!request) {
      return createErrorFeedback(
        `Transport request ${params.transportRequestId} not found.`,
        {
          code: 'NOT_FOUND',
        },
      );
    }

    // Check duplicate assignment
    const existingAssignments = await this.repo.getAll();
    const duplicate = existingAssignments.find(
      (a) =>
        (a.transportRequestId === request.id ||
          (a.transportRequestRef &&
            (a.transportRequestRef === request.publicRef ||
              a.transportRequestRef === request.displayRef))) &&
        [
          'AWAITING_ACK',
          'ACK_OVERDUE',
          'ACKNOWLEDGED',
          'IN_PROGRESS',
          'DISCREPANCY',
        ].includes(a.status),
    );
    if (duplicate) {
      return createErrorFeedback(
        `Transport request ${request.displayRef || request.publicRef} already has an active assignment (${duplicate.publicRef || duplicate.id}${duplicate.driverName ? ` assigned to ${duplicate.driverName}` : ''}). Please use the Reassign page to change driver or vehicle.`,
        { code: 'BUSINESS_CONFLICT' },
      );
    }

    // 2. Load & Validate Vehicle (PRD 4.2)
    let vehicle = await vehicleRepository.getById(params.vehicleId);
    if (!vehicle) {
      vehicle = await vehicleRepository.findByRegistration(params.vehicleId);
    }
    if (!vehicle) {
      return createErrorFeedback(`Vehicle ${params.vehicleId} not found.`, {
        code: 'NOT_FOUND',
      });
    }

    if (vehicle.verificationStatus !== 'VERIFIED') {
      return createErrorFeedback(
        `Vehicle ${vehicle.registrationNumber} cannot be assigned: registration certificate is not verified (${vehicle.verificationStatus}).`,
        { code: 'VALIDATION_ERROR' },
      );
    }

    const reqPayload =
      request.cargo.weightTonnes || request.cargo.weightKg / 1000;
    if (
      !Number.isFinite(reqPayload) ||
      reqPayload <= 0 ||
      !Number.isFinite(request.cargo.volumeM3) ||
      request.cargo.volumeM3 <= 0
    ) {
      return createErrorFeedback(
        `Booked cargo weight or volume is incomplete. Ask the seller to complete readiness and dimensions; ${BRAND_CONFIG.name} will not invent provisional cargo.`,
        { code: 'VALIDATION_ERROR' },
      );
    }
    if (vehicle.capacity.payloadTonnes < reqPayload) {
      return createErrorFeedback(
        `Vehicle ${vehicle.registrationNumber} payload capacity (${vehicle.capacity.payloadTonnes} t) is insufficient for cargo weight (${reqPayload} t).`,
        { code: 'VALIDATION_ERROR' },
      );
    }

    const reqVolume = request.cargo.volumeM3;
    if (vehicle.capacity.volumeM3 < reqVolume) {
      return createErrorFeedback(
        `Vehicle ${vehicle.registrationNumber} usable volume (${vehicle.capacity.volumeM3} mÂ³) is insufficient for cargo volume (${reqVolume} mÂ³).`,
        { code: 'VALIDATION_ERROR' },
      );
    }

    // Check vehicle conflict
    const vConflict = await this.repo.isVehicleConflicted(vehicle.id);
    if (vConflict.conflicted || vehicle.status !== 'AVAILABLE') {
      return createErrorFeedback(
        `Cannot assign vehicle ${vehicle.registrationNumber}: ${vConflict.conflictReason || `vehicle status is ${vehicle.status}`}.`,
        { code: 'BUSINESS_CONFLICT' },
      );
    }

    // 3. Load & Validate Driver (PRD 4.4)
    const driver = await driverRepository.getById(params.driverId);
    if (!driver) {
      return createErrorFeedback(`Driver ${params.driverId} not found.`, {
        code: 'NOT_FOUND',
      });
    }

    if (driver.kycStatus !== 'VERIFIED') {
      return createErrorFeedback(
        `Driver ${driver.fullName} cannot be assigned: KYC verification is ${driver.kycStatus}.`,
        { code: 'VALIDATION_ERROR' },
      );
    }

    const dConflict = await this.repo.isDriverConflicted(driver.id);
    const isDriverAvailable =
      driver.status === 'AVAILABLE' ||
      driver.status === 'ACTIVE' ||
      (driver.dutyStatus && driver.dutyStatus.toUpperCase() === 'ON_DUTY');

    if (dConflict.conflicted || !isDriverAvailable) {
      return createErrorFeedback(
        `Cannot assign driver ${driver.fullName}: ${dConflict.conflictReason || `driver status is ${driver.status}`}.`,
        { code: 'BUSINESS_CONFLICT' },
      );
    }

    // The API transaction owns assignment identities, timestamps and resource state.
    const assignmentData = {
      transportRequestId: request.id,
      vehicleId: vehicle.id,
      driverId: driver.id,
      plannedStartAt: params.plannedStartAt,
      plannedEndAt: params.plannedEndAt,
      resumeTripId: params.resumeTripId,
      expectedTripVersion: params.expectedTripVersion,
      capacityHoldId: params.capacityHoldId,
      poolingRequestIds: params.poolingRequestIds,
      operatorReviewNote: params.operatorReviewNote,
      operatorReviewConfirmed: params.operatorReviewConfirmed,
      stops: params.stops,
      legs: params.legs,
    };

    return executeSafeOperation(
      'Create assignment',
      () => this.repo.create(assignmentData),
      (a) =>
        `Assignment created: ${a.vehicleRegistration} and ${a.driverName} assigned to ${request.displayRef}.`,
    );
  }

  /**
   * Simulates driver mobile acknowledgment of a dispatched trip (PRD 4.12).
   */
  async acknowledgeTrip(id: string): Promise<DriverAssignment> {
    return this.repo.acknowledge(id);
  }

  /**
   * Safe acknowledgment with standardized operation feedback (PRD 0.17).
   */
  async safeAcknowledgeTrip(
    id: string,
  ): Promise<OperationFeedback<DriverAssignment>> {
    const existing = await this.repo.getById(id);
    if (!existing) {
      return createErrorFeedback(`Assignment ${id} not found.`, {
        code: 'NOT_FOUND',
      });
    }

    return executeSafeOperation(
      'Acknowledge trip',
      () => this.repo.acknowledge(id),
      (a) =>
        `Trip ${a.publicRef || a.id.replace('TR-2026-', 'TR-')} acknowledged by driver.`,
    );
  }

  /**
   * Advances milestone for the demo (PRD 4.14).
   * Releases vehicle and driver resources when trip completes.
   */
  async safeAdvanceMilestone(
    assignmentId: string,
    targetKind: MilestoneKind,
    notes?: string,
  ): Promise<OperationFeedback<DriverAssignment>> {
    const existing = await this.repo.getById(assignmentId);
    if (!existing) {
      return createErrorFeedback(`Assignment ${assignmentId} not found.`, {
        code: 'NOT_FOUND',
      });
    }

    return executeSafeOperation(
      'Advance milestone',
      async () => {
        const updated = await this.repo.advanceMilestone(
          assignmentId,
          targetKind,
          notes,
        );

        // If trip completed, release resources
        if (targetKind === 'COMPLETED') {
          await vehicleRepository.update(updated.vehicleId, {
            status: 'AVAILABLE',
            activeTripRef: undefined,
          });
          await driverRepository.update(updated.driverId, {
            status: 'AVAILABLE',
            activeJobRef: undefined,
          });
        }

        return updated;
      },
      () => `Milestone updated to ${targetKind.replace(/_/g, ' ')}.`,
    );
  }

  /**
   * Reassigns an active trip to a replacement vehicle and/or driver with recorded reasoning (PRD 4.16 & 4.17).
   */
  async reassignTrip(params: {
    assignmentId: string;
    newVehicleId: string;
    newVehicleRegistration: string;
    newDriverId: string;
    newDriverName: string;
    reason: string;
  }): Promise<DriverAssignment> {
    const result = await this.repo.reassign(params);
    return result.assignment;
  }

  /**
   * Reassigns an active trip with validation, replacement rechecking, and operation feedback (PRD 4.17).
   */
  async safeReassignTrip(params: {
    assignmentId: string;
    newVehicleId: string;
    newVehicleRegistration: string;
    newDriverId: string;
    newDriverName: string;
    reason?: string;
  }): Promise<OperationFeedback<DriverAssignment>> {
    if (!params.assignmentId) {
      return createErrorFeedback('Assignment identifier is required.', {
        code: 'VALIDATION_ERROR',
        fieldErrors: { assignmentId: 'Required' },
      });
    }

    if (params.reason !== undefined && !params.reason.trim()) {
      return createErrorFeedback(
        'A valid reason is required for trip reassignment.',
        {
          code: 'VALIDATION_ERROR',
          fieldErrors: { reason: 'Required' },
        },
      );
    }

    const effectiveReason =
      params.reason && params.reason.trim()
        ? params.reason.trim()
        : 'Fleet owner operational reassignment';

    if (!params.newVehicleRegistration || !params.newVehicleId) {
      return createErrorFeedback('Replacement vehicle must be specified.', {
        code: 'VALIDATION_ERROR',
        fieldErrors: { vehicle: 'Required' },
      });
    }

    if (!params.newDriverName || !params.newDriverId) {
      return createErrorFeedback('Replacement driver must be specified.', {
        code: 'VALIDATION_ERROR',
        fieldErrors: { driver: 'Required' },
      });
    }

    const existing = await this.repo.getById(params.assignmentId);
    if (!existing) {
      return createErrorFeedback(
        `Assignment ${params.assignmentId} not found.`,
        {
          code: 'NOT_FOUND',
        },
      );
    }

    if (existing.status === 'COMPLETED' || existing.category === 'COMPLETED') {
      return createErrorFeedback(
        'Cannot reassign trip: assignment is already completed.',
        {
          code: 'BUSINESS_CONFLICT',
        },
      );
    }

    // 1. Recheck replacement vehicle eligibility & conflict (PRD 4.16)
    let newVeh = await vehicleRepository.getById(params.newVehicleId);
    if (!newVeh) {
      newVeh = await vehicleRepository.findByRegistration(
        params.newVehicleRegistration,
      );
    }
    if (!newVeh && params.newVehicleId) {
      const allVeh = await vehicleRepository.getAll();
      newVeh =
        allVeh.find(
          (v) =>
            v.publicRef?.toLowerCase() === params.newVehicleId.toLowerCase() ||
            v.registrationNumber.toLowerCase() ===
              params.newVehicleRegistration.toLowerCase(),
        ) || null;
    }
    if (!newVeh) {
      return createErrorFeedback(
        `Replacement vehicle ${params.newVehicleRegistration} not found.`,
        {
          code: 'NOT_FOUND',
        },
      );
    }

    if (newVeh.verificationStatus !== 'VERIFIED') {
      return createErrorFeedback(
        `Replacement vehicle ${newVeh.registrationNumber} is not verified (${newVeh.verificationStatus}).`,
        { code: 'VALIDATION_ERROR' },
      );
    }

    const vConflict = await this.repo.isVehicleConflicted(
      newVeh.id,
      existing.id,
    );
    if (vConflict.conflicted && newVeh.id !== existing.vehicleId) {
      return createErrorFeedback(
        `Replacement vehicle ${newVeh.registrationNumber} has a conflict: ${vConflict.conflictReason}.`,
        { code: 'BUSINESS_CONFLICT' },
      );
    }

    // 2. Recheck replacement driver eligibility & conflict (PRD 4.16)
    let newDrv = await driverRepository.getById(params.newDriverId);
    if (!newDrv) {
      const allDrv = await driverRepository.getAll();
      newDrv =
        allDrv.find(
          (d) =>
            d.publicRef?.toLowerCase() === params.newDriverId.toLowerCase() ||
            (params.newDriverName &&
              d.fullName.toLowerCase() === params.newDriverName.toLowerCase()),
        ) || null;
    }
    if (!newDrv) {
      return createErrorFeedback(
        `Replacement driver ${params.newDriverId} not found.`,
        {
          code: 'NOT_FOUND',
        },
      );
    }

    if (newDrv.kycStatus !== 'VERIFIED') {
      return createErrorFeedback(
        `Replacement driver ${newDrv.fullName} is not verified (${newDrv.kycStatus}).`,
        { code: 'VALIDATION_ERROR' },
      );
    }

    const dConflict = await this.repo.isDriverConflicted(
      newDrv.id,
      existing.id,
    );
    if (dConflict.conflicted && newDrv.id !== existing.driverId) {
      return createErrorFeedback(
        `Replacement driver ${newDrv.fullName} has a conflict: ${dConflict.conflictReason}.`,
        { code: 'BUSINESS_CONFLICT' },
      );
    }

    if (newVeh.id === existing.vehicleId && newDrv.id === existing.driverId) {
      return createErrorFeedback(
        'Replacement vehicle and driver cannot both be identical to the currently assigned pair.',
        { code: 'BUSINESS_CONFLICT' },
      );
    }

    // 3. Execute reassignment & update resource statuses
    return executeSafeOperation(
      'Reassign trip',
      async () => {
        // Release old vehicle if changed
        if (existing.vehicleId !== newVeh.id) {
          await vehicleRepository.update(existing.vehicleId, {
            status: 'AVAILABLE',
            activeTripRef: undefined,
          });
          await vehicleRepository.update(newVeh.id, {
            status: 'ON_ASSIGNMENT',
            activeTripRef: existing.publicRef || existing.id,
          });
        }

        // Release old driver if changed
        if (existing.driverId !== newDrv.id) {
          await driverRepository.update(existing.driverId, {
            status: 'AVAILABLE',
            activeJobRef: undefined,
          });
          await driverRepository.update(newDrv.id, {
            status: 'ON_ASSIGNMENT',
            activeJobRef: existing.publicRef || existing.id,
          });
        }

        const reassignedRes: any = await this.repo.reassign({
          ...params,
          tripId: existing.tripId || existing.id,
          currentAssignmentId: existing.id,
          newVehicleId: newVeh.id,
          vehicleId: newVeh.id,
          newDriverId: newDrv.id,
          driverId: newDrv.id,
          reason: effectiveReason,
        });

        return reassignedRes?.assignment || reassignedRes;
      },
      (a) =>
        `Trip ${a.publicRef || a.id.replace('TR-2026-', 'TR-')} successfully reassigned to ${params.newVehicleRegistration} (${params.newDriverName}).`,
    );
  }

  /**
   * Computes operational metrics for dispatched trips (PRD 1.12).
   */
  async getAssignmentSummary(
    preloaded?: DriverAssignment[],
  ): Promise<AssignmentSummary> {
    const all = preloaded ?? (await this.listAssignments());
    return {
      total: all.length,
      awaitingAck: all.filter((a) => a.status === 'AWAITING_ACK').length,
      exceptions: all.filter((a) =>
        ['ACK_OVERDUE', 'DISCREPANCY'].includes(a.status),
      ).length,
      active: all.filter((a) =>
        ['ACKNOWLEDGED', 'IN_PROGRESS'].includes(a.status),
      ).length,
      completed: all.filter((a) => a.status === 'COMPLETED').length,
    };
  }

  /**
   * Evaluates acknowledgement attention cue (PRD 1.15 & 4.12).
   * Acceptance criteria:
   * - Uses stored assignment timestamp and acknowledgement state.
   * - Overdue assignments are visible (1-hour window).
   * - Alerting does not automatically cancel an assignment.
   */
  async getAcknowledgementAttentionSummary(
    preloaded?: DriverAssignment[],
  ): Promise<{
    overdueCount: number;
    awaitingCount: number;
    overdueAssignments: DriverAssignment[];
  }> {
    const all = preloaded ?? (await this.listAssignments());
    const now = Date.now();
    const awaiting = all.filter(
      (a) => a.status === 'AWAITING_ACK' || a.status === 'ACK_OVERDUE',
    );
    const overdueAssignments = awaiting.filter((a) => {
      if (a.status === 'ACK_OVERDUE') return true;
      if (a.acknowledgementDueAt) {
        return new Date(a.acknowledgementDueAt).getTime() <= now;
      }
      return false;
    });

    return {
      overdueCount: overdueAssignments.length,
      awaitingCount: awaiting.length,
      overdueAssignments,
    };
  }
  /**
   * 1. Create planned trip (Step 6 API)
   */
  async createTrip(params: {
    requestId: string;
    plannedStartAt: string;
    plannedEndAt: string;
  }): Promise<any> {
    return (this.repo as any).createTrip(params);
  }

  /**
   * 2. Add consignment for multi-request pooling (Step 6 API)
   */
  async addConsignment(tripId: string, requestId: string): Promise<any> {
    return (this.repo as any).addConsignment(tripId, requestId);
  }

  /**
   * 3. Route & leg planning (Step 6 API)
   */
  async generateDemoRoute(tripId: string, params: any): Promise<any> {
    return (this.repo as any).generateDemoRoute(tripId, params);
  }

  /**
   * 4. Driver & vehicle assignment (Step 6 API)
   */
  async assignDriverAndVehicle(
    tripId: string,
    params: { driverId: string; vehicleId: string },
  ): Promise<DriverAssignment> {
    return (this.repo as any).assignDriverAndVehicle(tripId, params);
  }

  /**
   * Cancels a trip assignment (Step 7).
   */
  async cancelAssignment(assignmentId: string): Promise<void> {
    return (this.repo as any).cancelAssignment(assignmentId);
  }

  /**
   * Safely cancels an assignment with operation feedback (Step 7).
   */
  async safeCancelAssignment(
    assignmentId: string,
  ): Promise<OperationFeedback<DriverAssignment>> {
    const existing = await this.repo.getById(assignmentId);
    if (!existing) {
      return createErrorFeedback(`Assignment ${assignmentId} not found.`, {
        code: 'NOT_FOUND',
      });
    }

    if (existing.status === 'COMPLETED') {
      return createErrorFeedback(
        'Cannot cancel assignment: trip is already completed.',
        {
          code: 'BUSINESS_CONFLICT',
        },
      );
    }

    return executeSafeOperation(
      'Cancel assignment',
      async () => {
        await (this.repo as any).cancelAssignment(assignmentId);
        // Release vehicle and driver resources
        try {
          await vehicleRepository.update(existing.vehicleId, {
            status: 'AVAILABLE',
            activeTripRef: undefined,
          });
        } catch {}
        try {
          await driverRepository.update(existing.driverId, {
            status: 'AVAILABLE',
            activeJobRef: undefined,
          });
        } catch {}

        const updated = await this.repo.getById(assignmentId);
        return updated || existing;
      },
      (a) => `Assignment ${a.publicRef || a.id} has been cancelled.`,
    );
  }

  /**
   * Fetches load events for a trip (Step 7).
   */
  async getLoadEvents(tripId: string): Promise<LoadEvent[]> {
    return (this.repo as any).getLoadEvents(tripId);
  }

  /**
   * Safely fetches load events with operation feedback (Step 7).
   */
  async safeGetLoadEvents(
    tripId: string,
  ): Promise<OperationFeedback<LoadEvent[]>> {
    return executeSafeOperation(
      'Fetch load events',
      () => this.getLoadEvents(tripId),
      (events) => `Loaded ${events.length} load event(s).`,
    );
  }

  /**
   * Fetches incidents for a trip (Step 7).
   */
  async getTripIncidents(tripId: string): Promise<TripIncident[]> {
    return (this.repo as any).getTripIncidents(tripId);
  }

  /**
   * Safely fetches incidents with operation feedback (Step 7).
   */
  async safeGetTripIncidents(
    tripId: string,
  ): Promise<OperationFeedback<TripIncident[]>> {
    return executeSafeOperation(
      'Fetch trip incidents',
      () => this.getTripIncidents(tripId),
      (incidents) => `Loaded ${incidents.length} incident(s).`,
    );
  }

  /**
   * Fetches details for a specific incident (Step 7).
   */
  async getIncidentById(incidentId: string): Promise<TripIncident> {
    return (this.repo as any).getIncidentById(incidentId);
  }

  /**
   * Safely fetches incident details with operation feedback (Step 7).
   */
  async safeGetIncidentById(
    incidentId: string,
  ): Promise<OperationFeedback<TripIncident>> {
    return executeSafeOperation(
      'Fetch incident details',
      () => this.getIncidentById(incidentId),
      (inc) => `Incident ${inc.publicRef || inc.id} details retrieved.`,
    );
  }

  /**
   * Updates and resolves an incident (Step 7).
   */
  async updateIncident(
    incidentId: string,
    params: { status: 'RESOLVED'; resolutionNotes: string },
  ): Promise<TripIncident> {
    return (this.repo as any).updateIncident(incidentId, params);
  }

  /**
   * Safely resolves an incident with validation and operation feedback (Step 7).
   */
  async safeUpdateIncident(
    incidentId: string,
    params: { status: 'RESOLVED'; resolutionNotes: string },
  ): Promise<OperationFeedback<TripIncident>> {
    if (!incidentId) {
      return createErrorFeedback('Incident ID is required.', {
        code: 'VALIDATION_ERROR',
      });
    }
    const cleanNotes = (params.resolutionNotes || '').trim();
    if (!cleanNotes) {
      return createErrorFeedback(
        'Resolution notes are required to resolve an incident.',
        {
          code: 'VALIDATION_ERROR',
          fieldErrors: { resolutionNotes: 'Resolution notes are required' },
        },
      );
    }

    return executeSafeOperation(
      'Resolve incident',
      () =>
        this.updateIncident(incidentId, {
          status: 'RESOLVED',
          resolutionNotes: cleanNotes,
        }),
      (inc) => `Incident ${inc.publicRef || inc.id} resolved successfully.`,
    );
  }

  /**
   * Resolves a load discrepancy event.
   */
  async resolveLoadEvent(
    tripId: string,
    eventId: string,
    note?: string,
  ): Promise<void> {
    return (this.repo as any).resolveLoadEvent(tripId, eventId, note);
  }

  /**
   * Safely resolves a load event with operation feedback.
   */
  async safeResolveLoadEvent(
    tripId: string,
    eventId: string,
    note?: string,
  ): Promise<OperationFeedback<void>> {
    const cleanNote = (note || 'Resolved discrepancy during inspection').trim();
    if (cleanNote.length < 5) {
      return createErrorFeedback(
        'Resolution note must be at least 5 characters long.',
        {
          code: 'VALIDATION_ERROR',
          fieldErrors: { note: 'Min 5 characters required' },
        },
      );
    }
    return executeSafeOperation(
      'Resolve load event',
      () => this.resolveLoadEvent(tripId, eventId, cleanNote),
      () => 'Load discrepancy event resolved successfully.',
    );
  }

  /**
   * Fetches trip exceptions (breakdowns, delays, unavailability).
   */
  async getTripExceptions(tripId: string): Promise<any[]> {
    return (this.repo as any).getTripExceptions(tripId);
  }

  /**
   * Safely fetches trip exceptions with operation feedback.
   */
  async safeGetTripExceptions(
    tripId: string,
  ): Promise<OperationFeedback<any[]>> {
    return executeSafeOperation(
      'Fetch trip exceptions',
      () => this.getTripExceptions(tripId),
      (exceptions) => `Retrieved ${exceptions.length} exception(s).`,
    );
  }

  /**
   * Resolves a trip exception with justification note.
   */
  async resolveTripException(
    tripId: string,
    exceptionId: string,
    note: string,
  ): Promise<any> {
    return (this.repo as any).resolveTripException(tripId, exceptionId, note);
  }

  /**
   * Safely resolves a trip exception with validation and operation feedback.
   */
  async safeResolveTripException(
    tripId: string,
    exceptionId: string,
    note: string,
  ): Promise<OperationFeedback<any>> {
    const cleanNote = (note || '').trim();
    if (cleanNote.length < 10) {
      return createErrorFeedback(
        'Resolution note must be at least 10 characters long.',
        {
          code: 'VALIDATION_ERROR',
          fieldErrors: { note: 'Note too short (min 10 characters)' },
        },
      );
    }
    return executeSafeOperation(
      'Resolve trip exception',
      () => this.resolveTripException(tripId, exceptionId, cleanNote),
      () => 'Trip exception resolved successfully.',
    );
  }

  /**
   * Fetches mid-trip vehicle replacement approvals.
   */
  async getTripChangeApprovals(tripId: string): Promise<any[]> {
    return (this.repo as any).getTripChangeApprovals(tripId);
  }

  /**
   * Safely fetches change approvals with operation feedback.
   */
  async safeGetTripChangeApprovals(
    tripId: string,
  ): Promise<OperationFeedback<any[]>> {
    return executeSafeOperation(
      'Fetch change approvals',
      () => this.getTripChangeApprovals(tripId),
      (approvals) => `Retrieved ${approvals.length} approval record(s).`,
    );
  }

  /**
   * Fetches real-time vehicle telematics location for active trip.
   */
  async getTripLocation(tripId: string): Promise<any> {
    return (this.repo as any).getTripLocation(tripId);
  }

  /**
   * Updates demo e-way bill assigned vehicle.
   */
  async updateVehicleEwayBill(
    tripId: string,
    params: {
      demoReference: string;
      vehicleNumber: string;
      reasonCode: 'BREAKDOWN' | 'TRANSSHIPMENT';
      reasonRemark: string;
    },
  ): Promise<any> {
    return (this.repo as any).updateVehicleEwayBill(tripId, params);
  }

  /**
   * Safely updates demo e-way bill assigned vehicle with operation feedback.
   */
  async safeUpdateVehicleEwayBill(
    tripId: string,
    params: {
      demoReference: string;
      vehicleNumber: string;
      reasonCode: 'BREAKDOWN' | 'TRANSSHIPMENT';
      reasonRemark: string;
    },
  ): Promise<OperationFeedback<any>> {
    return executeSafeOperation(
      'Update e-way bill vehicle',
      () => this.updateVehicleEwayBill(tripId, params),
      () => `E-way bill updated for vehicle ${params.vehicleNumber}.`,
    );
  }
}

export const assignmentService = new AssignmentService();
