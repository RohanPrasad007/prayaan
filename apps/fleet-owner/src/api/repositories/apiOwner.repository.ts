import { httpClient } from '../client/httpClient';
import { OwnerBusiness, OwnerProfile } from '@/models';
import {
  mapOwnerBusinessFromDb,
  mapOwnerProfileFromDb,
} from '../mappers/owner.mapper';
import { ValidationError } from '@/repositories/errors';
import { apiAuthRepository } from './apiAuth.repository';
import { parseFleetContext, saveFleetPreference } from '../fleet-context';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(id?: string | null): boolean {
  if (!id || typeof id !== 'string') return false;
  return UUID_REGEX.test(id.trim());
}

export interface CreateFleetBusinessInput {
  name: string;
  contactPersonName?: string;
  phone?: string;
  city?: string;
  state?: string;
  gstin?: string;
}

export interface FleetMetricsData {
  totalVehicles: number;
  activeVehicles: number;
  maintenanceVehicles: number;
  unavailableVehicles: number;
  totalDrivers: number;
  onDutyDrivers: number;
  pendingRequestsCount: number;
  activeTripsCount: number;
  monthlyCompletedTrips: number;
}

export class ApiOwnerRepository {
  private actorSnapshot(): string {
    const actor = apiAuthRepository.resolveSession().session?.userId;
    if (!actor)
      throw new ValidationError(
        'OwnerProfile',
        'Resolve the Fleet account before loading private data.',
      );
    return actor;
  }
  private assertActor(actor: string): void {
    if (apiAuthRepository.resolveSession().session?.userId !== actor)
      throw new Error('Fleet account changed while loading private data.');
  }

  clearActiveBusinessId(): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem('fleet_owner_business_id');
        window.localStorage.removeItem('prayaan_active_business_id');
      } catch {
        // sandbox safety
      }
    }
  }

  setActiveBusinessId(id: string): void {
    if (!id || id.trim() === '') {
      this.clearActiveBusinessId();
      return;
    }
    const trimmed = id.trim();
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem('fleet_owner_business_id', trimmed);
        window.localStorage.setItem('prayaan_active_business_id', trimmed);
      } catch {
        // sandbox safety
      }
    }
  }

  /** Returns only the current server-resolved Fleet context. Persisted UUIDs,
   * kind/role guesses and membership-array order never grant workspace access. */
  getActiveBusinessId(): string {
    const { session, isValid } = apiAuthRepository.resolveSession();

    // If there is no authenticated session or session is invalid/inactive, do not return any stored UUID
    if (!isValid || !session || !session.active || !session.user) {
      return '';
    }

    if (!session.userId || session.user.userId !== session.userId) return '';
    try {
      const context = parseFleetContext(session.fleetContext, session.userId);
      if (context.state !== 'READY') {
        this.clearActiveBusinessId();
        return '';
      }
      this.setActiveBusinessId(context.context!.businessId);
      return context.context!.businessId;
    } catch {
      this.clearActiveBusinessId();
      return '';
    }
  }

  getCurrentWorkspaceId(): string {
    const activeId = this.getActiveBusinessId();
    return activeId || '';
  }

  async createFleetBusiness(
    input: CreateFleetBusinessInput,
  ): Promise<OwnerBusiness> {
    const actor = apiAuthRepository.resolveSession().session?.userId;
    if (!actor)
      throw new ValidationError(
        'OwnerBusiness',
        'Resolve the authenticated Fleet account before creating a business.',
      );
    const assertActor = () => {
      if (apiAuthRepository.resolveSession().session?.userId !== actor)
        throw new Error(
          'Fleet account changed during onboarding. Resolve the current account.',
        );
    };
    // 1. Update display name via PATCH /api/v1/me/profile if contactPersonName provided
    if (input.contactPersonName && input.contactPersonName.trim().length >= 2) {
      try {
        await httpClient.patch('/api/v1/me/profile', {
          displayName: input.contactPersonName.trim(),
        });
      } catch (err) {
        console.warn(
          'Could not update profile display name during onboarding:',
          err,
        );
      }
    }

    // 2. Register business via POST /api/v1/businesses
    const payload = {
      name: input.name.trim(),
      kind: 'FLEET_OWNER',
      capabilities: ['FLEET_OPERATOR'],
    };

    assertActor();
    const res = await httpClient.post<any>('/api/v1/businesses', payload);
    const data = res?.data || res;
    if (!data || !data.id || !isValidUuid(data.id)) {
      throw new Error('Backend failed to return a valid business UUID.');
    }

    assertActor();
    saveFleetPreference(actor, data.id);
    const created = mapOwnerBusinessFromDb(data);

    return created;
  }

  async getBusiness(): Promise<OwnerBusiness> {
    const actor = this.actorSnapshot();
    const workspaceId = this.getActiveBusinessId();
    if (!isValidUuid(workspaceId)) {
      throw new ValidationError(
        'OwnerBusiness',
        'Active fleet business is required.',
      );
    }
    const data = await httpClient.get<any>(`/api/v1/businesses/${workspaceId}`);
    this.assertActor(actor);
    if (this.getActiveBusinessId() !== workspaceId)
      throw new Error('Fleet workspace changed while loading the business.');
    if (
      data?.id !== workspaceId ||
      data.kind !== 'FLEET_OWNER' ||
      typeof data.name !== 'string' ||
      !data.name.trim()
    )
      throw new Error('Invalid fleet business response.');
    return mapOwnerBusinessFromDb(data);
  }

  async updateBusiness(_data: Partial<OwnerBusiness>): Promise<OwnerBusiness> {
    throw new ValidationError(
      'OwnerBusiness',
      'Business profile editing is unavailable in connected mode.',
    );
  }

  async getProfile(): Promise<OwnerProfile> {
    const actor = this.actorSnapshot();
    const me = await httpClient.get<any>('/api/v1/me');
    this.assertActor(actor);
    if (me?.userId !== actor || !me?.profile)
      throw new Error('Invalid owner profile response.');
    return mapOwnerProfileFromDb({
      ...me.profile,
      auth_user_id: me.userId,
      phone_e164: me.phoneNumber,
      email: me.email,
    });
  }

  async updateProfile(data: Partial<OwnerProfile>): Promise<OwnerProfile> {
    if (
      Object.keys(data).some((field) => field !== 'displayName') ||
      !data.displayName?.trim()
    ) {
      throw new ValidationError(
        'OwnerProfile',
        'Only the display name can be changed in connected mode.',
      );
    }
    const actor = this.actorSnapshot();
    const updated = await httpClient.patch<any>('/api/v1/me/profile', {
      displayName: data.displayName.trim(),
    });
    this.assertActor(actor);
    if (updated?.display_name !== data.displayName.trim()) {
      throw new Error('Invalid owner profile update response.');
    }
    return this.getProfile();
  }

  /**
   * Fetches real-time fleet metrics.
   * GET /api/v1/fleet/metrics?businessId=<businessId>
   */
  async getFleetMetrics(businessId?: string): Promise<FleetMetricsData> {
    const actor = this.actorSnapshot();
    const currentBusinessId = this.getActiveBusinessId();
    const targetBusinessId = businessId || currentBusinessId;
    if (targetBusinessId !== currentBusinessId)
      throw new ValidationError(
        'OwnerBusiness',
        'Metrics must match the verified Fleet workspace.',
      );
    if (!isValidUuid(targetBusinessId)) {
      throw new ValidationError(
        'OwnerBusiness',
        'Active fleet business is required for metrics.',
      );
    }
    const res = await httpClient.get<FleetMetricsData>(
      '/api/v1/fleet/metrics',
      {
        params: { businessId: targetBusinessId },
      },
    );
    this.assertActor(actor);
    if (this.getActiveBusinessId() !== targetBusinessId)
      throw new Error('Fleet workspace changed while loading metrics.');
    if (!res || typeof res.totalVehicles !== 'number') {
      throw new Error('Invalid fleet metrics response.');
    }
    return res;
  }

  async reset(): Promise<void> {}
}

export const apiOwnerRepository = new ApiOwnerRepository();
