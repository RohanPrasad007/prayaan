import {
  vehicleRepository,
  VehicleRepository,
  VehicleEligibilityResult,
  assignmentRepository,
  AssignmentRepository,
  ownerRepository,
} from '@/repositories';
import { Vehicle, VehicleAvailabilityStatus } from '@/models';
import { VEHICLE_REGISTRATION_MESSAGE } from '@/api/client/apiError';
import {
  OperationFeedback,
  createErrorFeedback,
  executeSafeOperation,
} from './operationFeedback';

export interface VehicleFilter {
  status?: VehicleAvailabilityStatus | 'ALL';
  search?: string;
}

export interface FleetSummary {
  total: number;
  available: number;
  onAssignment: number;
  unavailable: number;
  verifiedCount: number;
}

/**
 * Fleet Vehicle Domain Service (PRD 0.16)
 *
 * Responsibilities:
 * - Queries and filters fleet vehicle records and technical specifications.
 * - Enforces vehicle eligibility rules (payload weight and volume capacity evaluated separately).
 * - Handles registration of new trucks and compliance verification links.
 * - Computes live fleet availability statistics.
 */
export class VehicleService {
  constructor(
    private repo: VehicleRepository = vehicleRepository,
    private assignmentRepo: AssignmentRepository = assignmentRepository,
  ) {}

  /**
   * Retrieves fleet vehicles matching optional filter parameters and current workspace (PRD 1.7).
   */
  async listVehicles(filters?: VehicleFilter): Promise<Vehicle[]> {
    const currentWorkspaceId = ownerRepository.getCurrentWorkspaceId();
    let items = await this.repo.getAll();
    items = items.filter(
      (v) => !v.ownerBusinessId || v.ownerBusinessId === currentWorkspaceId,
    );

    if (filters?.status && filters.status !== 'ALL') {
      items = items.filter((v) => v.status === filters.status);
    }

    if (filters?.search) {
      const q = filters.search.toLowerCase();
      items = items.filter(
        (v) =>
          v.registrationNumber.toLowerCase().includes(q) ||
          v.makeModel?.toLowerCase().includes(q) ||
          v.categoryName.toLowerCase().includes(q) ||
          v.associatedDriverName?.toLowerCase().includes(q),
      );
    }

    return items;
  }

  /**
   * Retrieves a vehicle by internal ID or license plate registration number.
   */
  async getVehicleById(
    idOrReg: string,
    requireDetail = false,
  ): Promise<Vehicle | null> {
    return requireDetail
      ? this.repo.getById(idOrReg, true)
      : this.repo.getById(idOrReg);
  }

  /**
   * Evaluates fleet vehicles against payload weight and volume requirements (PRD 4.1 & 4.2).
   * Specification rule: "Weight and volume are checked separately — passing one never offsets the other."
   */
  async checkEligibility(params: {
    requiredPayloadTonnes: number;
    requiredVolumeM3: number;
    requiredBodyType?: string | null;
  }): Promise<VehicleEligibilityResult[]> {
    const vehicles = await this.repo.getAll();
    const currentWorkspaceId = ownerRepository.getCurrentWorkspaceId();
    const workspaceVehicles = vehicles.filter(
      (v) => !v.ownerBusinessId || v.ownerBusinessId === currentWorkspaceId,
    );

    const results: VehicleEligibilityResult[] = [];
    for (const v of workspaceVehicles) {
      const reasons: string[] = [];

      // 1. Weight check
      const weightEligible =
        v.capacity.payloadTonnes >= params.requiredPayloadTonnes;
      if (!weightEligible) {
        reasons.push(
          `Payload capacity insufficient: ${params.requiredPayloadTonnes} t > ${v.capacity.payloadTonnes} t`,
        );
      }

      // 2. Volume check (checked separately — passing one never offsets the other)
      const volumeEligible = v.capacity.volumeM3 >= params.requiredVolumeM3;
      if (!volumeEligible) {
        reasons.push(
          `Volume capacity insufficient: ${params.requiredVolumeM3} m³ > ${v.capacity.volumeM3} m³`,
        );
      }

      // 3. Verification check
      const verificationEligible = v.verificationStatus === 'VERIFIED';
      if (!verificationEligible) {
        reasons.push(
          v.verificationStatus === 'UPLOADED_AWAITING_REVIEW'
            ? 'Verification pending (UPLOADED_AWAITING_REVIEW)'
            : `RC verification: ${v.verificationStatus}`,
        );
      }

      // 4. Availability & Active Conflict check (PRD 4.6)
      const conflict = await this.assignmentRepo.isVehicleConflicted(v.id);
      const isAvailableStatus = v.status === 'AVAILABLE';
      const availabilityEligible = isAvailableStatus && !conflict.conflicted;

      if (conflict.conflicted) {
        reasons.push(`Booking conflict: ${conflict.conflictReason}`);
      } else if (!isAvailableStatus) {
        reasons.push(`Vehicle status is ${v.status}`);
      }

      const isEligible =
        weightEligible &&
        volumeEligible &&
        verificationEligible &&
        availabilityEligible;

      results.push({
        vehicle: v,
        isEligible,
        reasons,
        weightEligible,
        volumeEligible,
        verificationEligible,
        availabilityEligible,
      });
    }

    return results;
  }

  /**
   * Registers a new vehicle into the fleet.
   */
  async registerVehicle(data: Partial<Vehicle>): Promise<Vehicle> {
    return this.repo.create(data);
  }

  /**
   * Registers a new vehicle with validation and standardized operation feedback (PRD 0.17).
   */
  async safeRegisterVehicle(
    data: Partial<Vehicle>,
  ): Promise<OperationFeedback<Vehicle>> {
    const fieldErrors: Record<string, string> = {};

    const rawData = data as any;
    const payload = data.capacity?.payloadTonnes ?? rawData.payloadTonnes ?? 0;
    const volume = data.capacity?.volumeM3 ?? rawData.usableVolumeM3 ?? 0;

    const cleanReg = data.registrationNumber
      ? data.registrationNumber.trim().toUpperCase()
      : '';
    if (!cleanReg || cleanReg.length < 6) {
      fieldErrors.registrationNumber =
        'Valid registration number is required (min 6 chars).';
    } else {
      const existing = await this.repo.findByRegistration(cleanReg);
      if (existing) {
        fieldErrors.registrationNumber = VEHICLE_REGISTRATION_MESSAGE;
      }
    }

    if (payload <= 0) {
      fieldErrors.payloadTonnes = 'Payload capacity must be greater than 0.';
    }

    if (volume <= 0) {
      fieldErrors.usableVolumeM3 = 'Usable volume must be greater than 0.';
    }

    if (Object.keys(fieldErrors).length > 0) {
      return createErrorFeedback(
        'Please fix the vehicle specification errors.',
        {
          code: 'VALIDATION_ERROR',
          fieldErrors,
        },
      );
    }

    const currentWorkspaceId = ownerRepository.getCurrentWorkspaceId();

    const payloadRecord: Partial<Vehicle> = {
      ...data,
      registrationNumber: cleanReg,
      ownerBusinessId: data.ownerBusinessId || currentWorkspaceId,
      capacity: {
        payloadKg: payload * 1000,
        payloadTonnes: payload,
        volumeM3: volume,
        packageCapacity: data.capacity?.packageCapacity,
      },
      status: data.status || 'AVAILABLE',
      verificationStatus: data.verificationStatus || 'UPLOADED_AWAITING_REVIEW',
    };

    return executeSafeOperation(
      'Register vehicle',
      () => this.repo.create(payloadRecord),
      (v) =>
        `Vehicle ${v.registrationNumber} registered as Draft. Upload RC to verify.`,
    );
  }

  /**
   * Updates an existing vehicle record.
   */
  async updateVehicle(id: string, updates: Partial<Vehicle>): Promise<Vehicle> {
    return this.repo.update(id, updates);
  }

  /**
   * Updates an existing vehicle with validation, duplicate checks, and conflict checks (PRD 3.6).
   */
  async safeUpdateVehicle(
    id: string,
    updates: Partial<Vehicle>,
  ): Promise<OperationFeedback<Vehicle>> {
    const existing = await this.repo.getById(id);
    if (!existing) {
      return createErrorFeedback(`Vehicle ${id} not found.`, {
        code: 'NOT_FOUND',
      });
    }

    const fieldErrors: Record<string, string> = {};

    // Validate registration number if provided
    let cleanReg = existing.registrationNumber;
    if (updates.registrationNumber) {
      cleanReg = updates.registrationNumber.trim().toUpperCase();
      if (cleanReg.length < 6) {
        fieldErrors.registrationNumber =
          'Valid registration number is required (min 6 chars).';
      } else if (cleanReg !== existing.registrationNumber.toUpperCase()) {
        fieldErrors.registrationNumber =
          'Registration number cannot be changed after creation.';
      }
    }

    // Validate capacity if provided
    const rawData = updates as any;
    const payload = updates.capacity?.payloadTonnes ?? rawData.payloadTonnes;
    const volume = updates.capacity?.volumeM3 ?? rawData.usableVolumeM3;

    if (payload !== undefined && payload <= 0) {
      fieldErrors.payloadTonnes = 'Payload capacity must be greater than 0.';
    }

    if (volume !== undefined && volume <= 0) {
      fieldErrors.usableVolumeM3 = 'Usable volume must be greater than 0.';
    }

    if (Object.keys(fieldErrors).length > 0) {
      return createErrorFeedback('Please fix the vehicle update errors.', {
        code: 'VALIDATION_ERROR',
        fieldErrors,
      });
    }

    // Check active assignment conflict if changing status to unavailable
    if (
      updates.status &&
      (updates.status === 'UNAVAILABLE' || updates.status === 'MAINTENANCE')
    ) {
      const allAssignments = await this.assignmentRepo.getAll();
      const activeTrip = allAssignments.find(
        (a) =>
          (a.vehicleId === existing.id ||
            a.vehicleRegistration === existing.registrationNumber) &&
          a.status !== 'COMPLETED' &&
          a.category !== 'COMPLETED',
      );
      if (activeTrip) {
        const tripRef = activeTrip.transportRequestRef
          ? activeTrip.transportRequestRef.replace('TR-2026-', 'TR-')
          : activeTrip.id.replace('TR-2026-', 'TR-');
        return createErrorFeedback(
          `Cannot change: active assignment ${tripRef}. Reassign or complete it first.`,
          { code: 'BUSINESS_CONFLICT' },
        );
      }
    }

    const updatedCapacity = {
      payloadKg:
        payload !== undefined ? payload * 1000 : existing.capacity.payloadKg,
      payloadTonnes:
        payload !== undefined ? payload : existing.capacity.payloadTonnes,
      volumeM3: volume !== undefined ? volume : existing.capacity.volumeM3,
      packageCapacity:
        updates.capacity?.packageCapacity ?? existing.capacity.packageCapacity,
    };

    const payloadRecord: Partial<Vehicle> = {
      ...updates,
      registrationNumber: cleanReg,
      capacity: updatedCapacity,
    };

    return executeSafeOperation(
      'Update vehicle',
      () => this.repo.update(existing.id, payloadRecord),
      (v) => `Vehicle ${v.registrationNumber} updated successfully.`,
    );
  }

  /**
   * Associates a driver with a vehicle bidirectionally (PRD 3.15).
   */
  async associateDriver(
    _vehicleId: string,
    _driverId: string | null,
  ): Promise<OperationFeedback<Vehicle>> {
    return createErrorFeedback(
      'Driver association is managed through trip assignment in connected mode.',
      {
        code: 'VALIDATION_ERROR',
      },
    );
  }

  /**
   * Updates availability status of a vehicle (AVAILABLE, ON_ASSIGNMENT, UNAVAILABLE, MAINTENANCE).
   */
  async updateAvailability(
    id: string,
    status: VehicleAvailabilityStatus,
  ): Promise<Vehicle> {
    return this.repo.updateAvailability(id, status);
  }

  /**
   * Updates availability status with active assignment safety check and operation feedback (PRD 0.17).
   */
  async safeUpdateAvailability(
    id: string,
    status: VehicleAvailabilityStatus,
  ): Promise<OperationFeedback<Vehicle>> {
    const vehicle = await this.repo.getById(id);
    if (!vehicle) {
      return createErrorFeedback(`Vehicle ${id} not found.`, {
        code: 'NOT_FOUND',
      });
    }

    // Business rule (PRD 3.14): A vehicle on an active assignment cannot be marked available incorrectly
    if (status === 'AVAILABLE' && vehicle.status === 'ON_ASSIGNMENT') {
      const assignments = await this.assignmentRepo.getAll();
      const activeTrip = assignments.find(
        (a) =>
          (a.vehicleId === vehicle.id ||
            a.vehicleRegistration === vehicle.registrationNumber) &&
          a.status !== 'COMPLETED' &&
          a.category !== 'COMPLETED' &&
          a.status !== 'CANCELLED',
      );

      if (activeTrip) {
        const tripRef = activeTrip.transportRequestRef
          ? activeTrip.transportRequestRef.replace('TR-2026-', 'TR-')
          : activeTrip.id.replace('TR-2026-', 'TR-');
        return createErrorFeedback(
          `Cannot mark available: vehicle has active assignment ${tripRef}. Complete or reassign trip first.`,
          {
            code: 'BUSINESS_CONFLICT',
            data: vehicle,
          },
        );
      }
    }

    // Business rule: If setting UNAVAILABLE or MAINTENANCE, check if vehicle has an active assignment
    if (status === 'UNAVAILABLE' || status === 'MAINTENANCE') {
      const assignments = await this.assignmentRepo.getAll();
      const activeTrip = assignments.find(
        (a) =>
          (a.vehicleId === vehicle.id ||
            a.vehicleRegistration === vehicle.registrationNumber) &&
          a.status !== 'COMPLETED' &&
          a.category !== 'COMPLETED',
      );

      if (activeTrip) {
        const tripRef = activeTrip.transportRequestRef
          ? activeTrip.transportRequestRef.replace('TR-2026-', 'TR-')
          : activeTrip.id.replace('TR-2026-', 'TR-');
        return createErrorFeedback(
          `Cannot change: active assignment ${tripRef} on 02 Nov 06:00. Reassign first.`,
          {
            code: 'BUSINESS_CONFLICT',
            data: vehicle,
          },
        );
      }
    }

    return executeSafeOperation(
      'Update vehicle availability',
      () => this.repo.updateAvailability(id, status),
      (v) =>
        `Vehicle ${v.registrationNumber} availability updated to ${status}.`,
    );
  }

  /**
   * Aggregates fleet status metrics for dashboard headers and KPI cards.
   */
  /**
   * Triggers simulated verification for a vehicle.
   */
  async triggerDemoVerification(vehicleId: string): Promise<Vehicle> {
    return this.repo.triggerDemoVerification(vehicleId);
  }

  /**
   * Safely triggers simulated verification with standardized operation feedback.
   */
  async safeTriggerDemoVerification(
    vehicleId: string,
  ): Promise<OperationFeedback<Vehicle>> {
    return executeSafeOperation(
      'Simulate vehicle verification',
      () => this.triggerDemoVerification(vehicleId),
      (v) =>
        `Vehicle ${v.registrationNumber} verification simulated successfully.`,
    );
  }

  async getFleetSummary(): Promise<FleetSummary> {
    const all = await this.listVehicles();
    return {
      total: all.length,
      available: all.filter((v) => v.status === 'AVAILABLE').length,
      onAssignment: all.filter((v) => v.status === 'ON_ASSIGNMENT').length,
      unavailable: all.filter(
        (v) => v.status === 'UNAVAILABLE' || v.status === 'MAINTENANCE',
      ).length,
      verifiedCount: all.filter((v) => v.verificationStatus === 'VERIFIED')
        .length,
    };
  }

  /**
   * Calculates live fleet availability summary reconciled with active assignment conflicts (PRD 1.13).
   * Acceptance criteria:
   * - Availability follows local vehicle and assignment state.
   * - A vehicle with a conflicting active assignment is not falsely shown as free.
   * - Summary matches the fleet list.
   */
  async getLiveAvailabilitySummary(
    preloadedAssignments?: import('@/models').DriverAssignment[],
  ): Promise<{
    total: number;
    available: number;
    onAssignment: number;
    unavailable: number;
    conflictingCount: number;
    vehicles: Array<
      Vehicle & {
        hasConflict: boolean;
        effectiveStatus: VehicleAvailabilityStatus;
      }
    >;
  }> {
    const vehicles = await this.listVehicles();
    const currentWorkspaceId = ownerRepository.getCurrentWorkspaceId();
    const allAssignments =
      preloadedAssignments ?? (await this.assignmentRepo.getAll());
    const activeAssignments = allAssignments.filter(
      (a) =>
        (!a.ownerBusinessId || a.ownerBusinessId === currentWorkspaceId) &&
        a.status !== 'COMPLETED' &&
        a.category !== 'COMPLETED' &&
        a.status !== 'CANCELLED' &&
        a.status !== 'REASSIGNED',
    );

    const activeVehicleIds = new Set(
      activeAssignments.map((a) => a.vehicleId).filter(Boolean),
    );
    const activeVehicleRegs = new Set(
      activeAssignments
        .map((a) => a.vehicleRegistration?.toUpperCase())
        .filter(Boolean),
    );

    let availableCount = 0;
    let onAssignmentCount = 0;
    let unavailableCount = 0;
    let conflictingCount = 0;

    const mapped = vehicles.map((v) => {
      const hasConflict =
        v.status === 'AVAILABLE' &&
        (activeVehicleIds.has(v.id) ||
          activeVehicleRegs.has(v.registrationNumber.toUpperCase()));

      let effectiveStatus: VehicleAvailabilityStatus = v.status;
      if (hasConflict) {
        effectiveStatus = 'ON_ASSIGNMENT';
        conflictingCount++;
      }

      if (effectiveStatus === 'AVAILABLE') {
        availableCount++;
      } else if (effectiveStatus === 'ON_ASSIGNMENT') {
        onAssignmentCount++;
      } else {
        unavailableCount++;
      }

      return {
        ...v,
        hasConflict,
        effectiveStatus,
      };
    });

    return {
      total: vehicles.length,
      available: availableCount,
      onAssignment: onAssignmentCount,
      unavailable: unavailableCount,
      conflictingCount,
      vehicles: mapped,
    };
  }
}

export const vehicleService = new VehicleService();
