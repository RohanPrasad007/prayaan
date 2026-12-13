import { onTripAvailabilityReason } from './driverAvailabilityReason';
import {
  driverRepository,
  DriverRepository,
  DriverEligibilityResult,
  vehicleRepository,
  assignmentRepository,
  ownerRepository,
} from '@/repositories';
import { Driver, DriverAvailabilityStatus, DriverKycStatus } from '@/models';
import {
  OperationFeedback,
  createSuccessFeedback,
  createErrorFeedback,
  executeSafeOperation,
} from './operationFeedback';

export interface DriverFilter {
  status?: DriverAvailabilityStatus | 'ALL';
  kycStatus?: DriverKycStatus | 'ALL';
  search?: string;
}

export interface DriverSummary {
  total: number;
  available: number;
  onAssignment: number;
  offDuty: number;
  verifiedCount: number;
}

/**
 * Driver Domain Service (PRD 0.16)
 *
 * Responsibilities:
 * - Queries and manages registered fleet drivers.
 * - Enforces driver assignment eligibility: only KYC verified and AVAILABLE drivers can be assigned.
 * - Handles driver status updates and KYC workflow progression.
 * - Computes driver operational metrics.
 */
export class DriverService {
  constructor(private repo: DriverRepository = driverRepository) {}

  /**
   * Retrieves drivers matching optional filters and current workspace (PRD 1.7).
   */
  async listDrivers(filters?: DriverFilter): Promise<Driver[]> {
    const currentWorkspaceId = ownerRepository.getCurrentWorkspaceId();
    let items = await this.repo.getAll();
    items = items.filter(
      (d) => !d.ownerBusinessId || d.ownerBusinessId === currentWorkspaceId,
    );

    if (filters?.status && filters.status !== 'ALL') {
      items = items.filter((d) => d.status === filters.status);
    }

    if (filters?.kycStatus && filters.kycStatus !== 'ALL') {
      items = items.filter((d) => d.kycStatus === filters.kycStatus);
    }

    if (filters?.search) {
      const q = filters.search.toLowerCase();
      items = items.filter(
        (d) =>
          d.fullName.toLowerCase().includes(q) ||
          d.licenseNumber?.toLowerCase().includes(q) ||
          d.phoneE164.toLowerCase().includes(q) ||
          d.associatedVehicleRegistration?.toLowerCase().includes(q),
      );
    }

    return items;
  }

  /**
   * Retrieves all fleet drivers (alias for listDrivers).
   */
  async getAllDrivers(): Promise<Driver[]> {
    return this.listDrivers();
  }

  /**
   * Finds a driver by their identifier.
   */
  async getDriverById(id: string): Promise<Driver | null> {
    return this.repo.getById(id);
  }

  /**
   * Evaluates all fleet drivers for trip assignment eligibility (PRD 4.4).
   * Specification rule: "Only verified, available drivers can be assigned."
   */
  async checkAssignmentEligibility(
    candidateVehicleIdOrReg?: string,
  ): Promise<DriverEligibilityResult[]> {
    const drivers = await this.listDrivers();
    const cleanVeh = candidateVehicleIdOrReg
      ? candidateVehicleIdOrReg.trim().toUpperCase()
      : null;

    const results: DriverEligibilityResult[] = [];
    for (const d of drivers) {
      const reasons: string[] = [];

      // 1. KYC Verification check
      if (d.kycStatus !== 'VERIFIED') {
        reasons.push(
          d.kycStatus === 'UPLOADED_AWAITING_REVIEW'
            ? 'Uploaded â€” awaiting review (Not eligible)'
            : `KYC ${d.kycStatus.toLowerCase()} (Not eligible)`,
        );
      }

      // 2. Availability & Active Conflict check (PRD 4.6)
      const conflict = await assignmentRepository.isDriverConflicted(d.id);
      const isAvailableStatus =
        d.status === 'AVAILABLE' ||
        (d.status === 'ACTIVE' &&
          (d.dutyStatus === 'ON_DUTY' ||
            d.dutyStatus === 'on_duty' ||
            !d.dutyStatus));

      if (conflict.conflicted) {
        reasons.push(`Schedule conflict: ${conflict.conflictReason}`);
      } else if (!isAvailableStatus) {
        reasons.push(
          d.status === 'ON_ASSIGNMENT'
            ? onTripAvailabilityReason(d.activeJobRef)
            : `Driver status is ${d.status.toLowerCase().replace('_', ' ')}`,
        );
      }

      const isDesignated =
        !!cleanVeh &&
        (d.associatedVehicleRegistration?.trim().toUpperCase() === cleanVeh ||
          d.associatedVehicleId?.trim().toUpperCase() === cleanVeh);

      results.push({
        driver: d,
        isEligible: reasons.length === 0,
        reasons,
        isDesignated,
        isConflict: conflict.conflicted || d.status === 'ON_ASSIGNMENT',
      });
    }

    // Sort: designated driver first, then eligible drivers, then ineligible drivers
    results.sort((a, b) => {
      if (a.isDesignated && !b.isDesignated) return -1;
      if (!a.isDesignated && b.isDesignated) return 1;
      if (a.isEligible && !b.isEligible) return -1;
      if (!a.isEligible && b.isEligible) return 1;
      return a.driver.fullName.localeCompare(b.driver.fullName);
    });

    return results;
  }

  /**
   * Registers a new driver into the fleet.
   */
  async registerDriver(
    data: Partial<Driver> & { phoneNumber?: string; email?: string },
  ): Promise<Driver> {
    return this.repo.create(data);
  }

  /**
   * Registers a new driver with validation and standardized operation feedback (PRD 0.17).
   */
  async safeRegisterDriver(
    data: Partial<Driver> & { phoneNumber?: string; email?: string },
  ): Promise<OperationFeedback<Driver>> {
    const fieldErrors: Record<string, string> = {};

    if (!data.fullName || data.fullName.trim().length < 2) {
      fieldErrors.fullName = 'Driver full name is required (min 2 characters).';
    }

    const phone = (data.phoneNumber || data.phoneE164 || '').trim();
    const cleanPhone = phone.startsWith('+')
      ? phone.slice(1).replace(/\D/g, '')
      : phone.replace(/\D/g, '');
    if (
      !phone ||
      (cleanPhone.length !== 10 &&
        !(cleanPhone.length === 12 && cleanPhone.startsWith('91')))
    ) {
      fieldErrors.phoneNumber =
        'Valid 10-digit Indian mobile number is required (+91).';
    }

    const email = (data.email || '').trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      fieldErrors.email =
        'Valid driver login email is required for mobile app login.';
    }

    if (Object.keys(fieldErrors).length > 0) {
      return createErrorFeedback('Please fix the driver registration errors.', {
        code: 'VALIDATION_ERROR',
        fieldErrors,
      });
    }

    return executeSafeOperation(
      'Register driver',
      () => this.repo.create(data),
      (d) => `Driver ${d.fullName} registered successfully.`,
    );
  }

  async createDriver(data: any): Promise<Driver> {
    return this.registerDriver(data);
  }

  async safeCreateDriver(data: any): Promise<OperationFeedback<Driver>> {
    return this.safeRegisterDriver(data);
  }

  /**
   * Updates availability status of a driver (AVAILABLE, ON_ASSIGNMENT, OFF_DUTY).
   */
  async updateStatus(
    id: string,
    status: DriverAvailabilityStatus,
  ): Promise<Driver> {
    return this.repo.updateStatus(id, status);
  }

  /**
   * Updates driver availability status with validation and operation feedback (PRD 0.17).
   */
  async safeUpdateStatus(
    id: string,
    status: DriverAvailabilityStatus,
  ): Promise<OperationFeedback<Driver>> {
    const driver = await this.repo.getById(id);
    if (!driver) {
      return createErrorFeedback(`Driver ${id} not found.`, {
        code: 'NOT_FOUND',
      });
    }

    if (driver.status === 'ON_ASSIGNMENT' && status === 'OFF_DUTY') {
      return createErrorFeedback(
        `Cannot set ${driver.fullName} to Off Duty while on an active assignment. Reassign trip first.`,
        { code: 'BUSINESS_CONFLICT' },
      );
    }

    return executeSafeOperation(
      'Update driver status',
      () => this.repo.updateStatus(id, status),
      (d) => `Driver ${d.fullName} status updated to ${status}.`,
    );
  }

  /**
   * Updates driver KYC verification state.
   */
  async updateKycStatus(
    id: string,
    kycStatus: DriverKycStatus,
  ): Promise<Driver> {
    return this.repo.updateKycStatus(id, kycStatus);
  }

  /**
   * Associates a standing vehicle with a driver bidirectionally (PRD 3.15).
   * In API mode, calls PATCH /api/v1/drivers/:id/standing-vehicle.
   */
  async associateVehicle(
    driverId: string,
    vehicleIdOrReg: string | null,
  ): Promise<OperationFeedback<Driver>> {
    const driver = await this.repo.getById(driverId);
    if (!driver) {
      return createErrorFeedback(`Driver ${driverId} not found.`, {
        code: 'NOT_FOUND',
      });
    }

    let resolvedVehicleId: string | null = null;
    let regName: string | null = null;
    if (
      vehicleIdOrReg &&
      vehicleIdOrReg !== 'NONE' &&
      vehicleIdOrReg !== 'None (Unassign)' &&
      vehicleIdOrReg.trim() !== ''
    ) {
      const vehicle = await vehicleRepository.getById(vehicleIdOrReg);
      resolvedVehicleId = vehicle ? vehicle.id : vehicleIdOrReg;
      regName = vehicle?.registrationNumber || vehicleIdOrReg;
    }

    await this.repo.assignStandingVehicle(driver.id, resolvedVehicleId);
    const updatedDriver = await this.repo.getById(driver.id);
    return createSuccessFeedback(
      updatedDriver || driver,
      resolvedVehicleId
        ? `Vehicle ${regName || ''} associated with driver ${driver.fullName}.`
        : `Vehicle association removed from driver ${driver.fullName}.`,
    );
  }

  /**
   * Assigns or unassigns a standing vehicle to a driver (Step 5).
   */

  /**
   * Updates driver login email before mobile activation.
   */
  async updateDriverEmail(driverId: string, email: string): Promise<Driver> {
    return this.repo.updateDriverEmail(driverId, email);
  }

  /**
   * Updates driver login email with validation and operation feedback.
   */
  async safeUpdateDriverEmail(
    driverId: string,
    email: string,
  ): Promise<OperationFeedback<Driver>> {
    const cleanEmail = (email || '').trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return createErrorFeedback(
        'Please provide a valid driver login email address.',
        {
          code: 'VALIDATION_ERROR',
          fieldErrors: { email: 'Invalid email address format' },
        },
      );
    }

    return executeSafeOperation(
      'Update driver email',
      () => this.updateDriverEmail(driverId, cleanEmail),
      (d) => `Driver login email updated to ${d.email || cleanEmail}.`,
    );
  }

  async assignStandingVehicle(
    driverId: string,
    vehicleId: string | null,
  ): Promise<OperationFeedback<Driver>> {
    return this.associateVehicle(driverId, vehicleId);
  }

  /**
   * Generates a 32-character activation code for driver mobile app (Step 5).
   */
  async generateActivationCode(
    driverId: string,
  ): Promise<{ code: string; expiresInHours: number }> {
    return this.repo.generateActivationCode(driverId);
  }

  /**
   * Safely generates an activation code with standardized operation feedback.
   */
  async safeGenerateActivationCode(
    driverId: string,
  ): Promise<OperationFeedback<{ code: string; expiresInHours: number }>> {
    return executeSafeOperation(
      'Generate activation code',
      () => this.generateActivationCode(driverId),
      (res) => `Activation code generated: ${res.code}`,
    );
  }

  /**
   * Triggers simulated driver KYC verification (Step 5).
   */
  async triggerDemoKyc(driverId: string): Promise<{
    kycStatus: DriverKycStatus;
    rawResponse: any;
    driver?: Driver;
  }> {
    return this.repo.triggerDemoKyc(driverId);
  }

  /**
   * Safely triggers simulated driver KYC verification with standardized operation feedback.
   */
  async safeTriggerDemoKyc(driverId: string): Promise<
    OperationFeedback<{
      kycStatus: DriverKycStatus;
      rawResponse: any;
      driver?: Driver;
    }>
  > {
    return executeSafeOperation(
      'Simulate driver KYC verification',
      () => this.triggerDemoKyc(driverId),
      (res) => `Driver KYC status updated to ${res.kycStatus}.`,
    );
  }

  /**
   * Retrieves KYC documents for a driver.
   */
  async getDriverKycDocuments(driverId: string): Promise<any[]> {
    return this.repo.getDriverKycDocuments(driverId);
  }

  /**
   * Safely retrieves KYC documents for a driver with operation feedback.
   */
  async safeGetDriverKycDocuments(
    driverId: string,
  ): Promise<OperationFeedback<any[]>> {
    return executeSafeOperation(
      'Get driver KYC documents',
      () => this.getDriverKycDocuments(driverId),
      (docs) => `Retrieved ${docs.length} KYC document(s).`,
    );
  }

  /**
   * Computes driver summary statistics for KPIs and headers for current workspace.
   */
  async getDriverSummary(): Promise<DriverSummary> {
    const all = await this.listDrivers();
    return {
      total: all.length,
      available: all.filter(
        (d) =>
          d.status === 'AVAILABLE' ||
          (d.status === 'ACTIVE' &&
            (d.dutyStatus === 'ON_DUTY' ||
              d.dutyStatus === 'on_duty' ||
              !d.dutyStatus)),
      ).length,
      onAssignment: all.filter((d) => d.status === 'ON_ASSIGNMENT').length,
      offDuty: all.filter((d) => d.status === 'OFF_DUTY').length,
      verifiedCount: all.filter((d) => d.kycStatus === 'VERIFIED').length,
    };
  }
}

export const driverService = new DriverService();
