import {
  ownerRepository,
  OwnerRepository,
  CreateFleetBusinessInput,
  FleetMetricsData,
} from '@/repositories';
import { OwnerBusiness, OwnerProfile } from '@/models';
import { OperationFeedback, executeSafeOperation } from './operationFeedback';

export type { FleetMetricsData };

/**
 * Fleet Owner & Workspace Domain Service (PRD 0.16)
 *
 * Responsibilities:
 * - Manages the owner business workspace identity and corporate details.
 * - Manages user profile identity and contact information.
 * - Coordinates workspace fleet aggregates.
 */
export class OwnerService {
  constructor(private repo: OwnerRepository = ownerRepository) {}

  /**
   * Resolves current active workspace business ID (PRD 1.7).
   */
  getCurrentWorkspaceId(): string {
    return this.repo.getCurrentWorkspaceId();
  }

  /**
   * Registers a new fleet owner business during onboarding.
   */
  async createFleetBusiness(
    input: CreateFleetBusinessInput,
  ): Promise<OwnerBusiness> {
    return this.repo.createFleetBusiness(input);
  }

  /**
   * Retrieves active fleet owner business workspace.
   */
  async getBusinessWorkspace(): Promise<OwnerBusiness> {
    return this.repo.getBusiness();
  }

  /**
   * Updates owner business workspace details.
   */
  async updateBusinessWorkspace(
    data: Partial<OwnerBusiness>,
  ): Promise<OwnerBusiness> {
    return this.repo.updateBusiness(data);
  }

  /**
   * Updates owner business workspace with operation feedback (PRD 0.17).
   */
  async safeUpdateBusinessWorkspace(
    data: Partial<OwnerBusiness>,
  ): Promise<OperationFeedback<OwnerBusiness>> {
    return executeSafeOperation(
      'Update business workspace',
      () => this.repo.updateBusiness(data),
      (b) => `Business workspace "${b.name}" updated successfully.`,
    );
  }

  /**
   * Retrieves authenticated fleet owner profile.
   */
  async getOwnerProfile(): Promise<OwnerProfile> {
    return this.repo.getProfile();
  }

  /**
   * Updates owner profile.
   */
  async updateOwnerProfile(data: Partial<OwnerProfile>): Promise<OwnerProfile> {
    return this.repo.updateProfile(data);
  }

  /**
   * Updates owner profile with operation feedback (PRD 0.17).
   */
  async safeUpdateOwnerProfile(
    data: Partial<OwnerProfile>,
  ): Promise<OperationFeedback<OwnerProfile>> {
    return executeSafeOperation(
      'Update owner profile',
      () => this.repo.updateProfile(data),
      (p) => `Owner profile for ${p.displayName} updated successfully.`,
    );
  }

  /**
   * Retrieves fleet operational metrics for current workspace.
   */
  async getFleetMetrics(businessId?: string): Promise<FleetMetricsData> {
    return this.repo.getFleetMetrics(businessId);
  }

  /**
   * Safely retrieves fleet operational metrics with operation feedback.
   */
  async safeGetFleetMetrics(
    businessId?: string,
  ): Promise<OperationFeedback<FleetMetricsData>> {
    return executeSafeOperation(
      'Fetch fleet metrics',
      () => this.getFleetMetrics(businessId),
      () => 'Fleet metrics retrieved successfully.',
    );
  }
}

export const ownerService = new OwnerService();
