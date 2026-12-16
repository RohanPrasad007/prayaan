import { ApiError } from '../client/apiError';
import { BRAND_CONFIG } from '@/config/brand';
import { httpClient } from '../client/httpClient';
import {
  Vehicle,
  VehicleAvailabilityStatus,
  VehicleEligibilityResult,
} from '@/models';
import { mapVehicleFromDb } from '../mappers/vehicle.mapper';
import { EntityNotFoundError, ValidationError } from '@/repositories/errors';
import { apiOwnerRepository, isValidUuid } from './apiOwner.repository';
import type {
  CreateFleetVehicleRequest,
  FleetVehicleRecord,
  FleetVehicleCategoryReference,
  FleetVehicleModelReference,
  UpdateFleetVehicleAvailabilityRequest,
  UpdateFleetVehicleRequest,
} from '@vt/api-contract';

type FleetVehicleUpdate = Partial<Vehicle> & Partial<UpdateFleetVehicleRequest>;

export class ApiVehicleRepository {
  /**
   * Retrieves all fleet vehicles for the active owner business.
   * GET /api/v1/vehicles?businessId=<businessId>
   */
  async getAll(): Promise<Vehicle[]> {
    const businessId = apiOwnerRepository.getActiveBusinessId();
    if (!businessId) {
      throw new ValidationError(
        'Vehicle',
        'Active business context is required to fetch fleet vehicles.',
        {
          businessId: 'Missing active business ID',
        },
      );
    }

    const list = await httpClient.get<FleetVehicleRecord[]>(
      '/api/v1/vehicles',
      {
        params: { businessId },
      },
    );

    if (apiOwnerRepository.getActiveBusinessId() !== businessId)
      throw new Error('Fleet business changed while loading vehicles.');
    if (!Array.isArray(list)) throw new Error('Invalid vehicle list response.');
    if (
      list.some(
        (row) => row.owner_business_id && row.owner_business_id !== businessId,
      )
    )
      throw new Error(
        'Vehicle response does not match the selected Fleet business.',
      );
    const items = list;
    return items.map(mapVehicleFromDb);
  }

  /**
   * Retrieves a vehicle by ID or registration number from the active fleet.
   */
  async getById(
    idOrReg: string,
    requireDetail = false,
  ): Promise<Vehicle | null> {
    if (!idOrReg) return null;
    const businessId = apiOwnerRepository.getActiveBusinessId();
    const clean = idOrReg.trim();

    // If ID is a valid UUID, attempt direct fetch first
    if (isValidUuid(clean)) {
      try {
        const res = await httpClient.get<FleetVehicleRecord>(
          `/api/v1/vehicles/${encodeURIComponent(clean)}`,
        );
        if (requireDetail && res?.id !== clean)
          throw new Error(
            'Vehicle detail did not match the requested vehicle. Refresh before editing.',
          );
        if (res?.id) {
          if (
            apiOwnerRepository.getActiveBusinessId() !== businessId ||
            (res.owner_business_id && res.owner_business_id !== businessId)
          )
            throw new Error(
              'Vehicle response does not match the selected Fleet business.',
            );
          return mapVehicleFromDb(res);
        }
      } catch (error) {
        if (
          apiOwnerRepository.getActiveBusinessId() !== businessId ||
          requireDetail ||
          (error instanceof ApiError && [401, 403].includes(error.status))
        )
          throw error;
        // Fall back to searching list
      }
    }

    const cleanUpper = clean.toUpperCase();
    const cleanStripped = cleanUpper.replace(/[^A-Z0-9]/g, '');

    const all = await this.getAll();
    const found =
      all.find((v) => {
        const vId = String(v.id || '').trim();
        const vReg = (v.registrationNumber || '').trim().toUpperCase();
        const vRegStripped = vReg.replace(/[^A-Z0-9]/g, '');

        return (
          vId === clean || vReg === cleanUpper || vRegStripped === cleanStripped
        );
      }) || null;
    if (!found || !requireDetail) return found;
    // Registration routes resolve via the roster, then require the authoritative
    // detail read. A roster row must never become an editable idle default.
    const detail = await httpClient.get<FleetVehicleRecord>(
      `/api/v1/vehicles/${encodeURIComponent(found.id)}`,
    );
    if (
      apiOwnerRepository.getActiveBusinessId() !== businessId ||
      detail?.id !== found.id ||
      detail.owner_business_id !== found.ownerBusinessId
    )
      throw new Error(
        'Vehicle detail did not match the current fleet vehicle. Refresh before editing.',
      );
    return mapVehicleFromDb(detail);
  }

  /**
   * Retrieves a vehicle by ID or throws EntityNotFoundError.
   */
  async getByIdOrFail(idOrReg: string): Promise<Vehicle> {
    const item = await this.getById(idOrReg);
    if (!item) {
      throw new EntityNotFoundError('Vehicle', idOrReg);
    }
    return item;
  }

  /**
   * Finds a vehicle by its registration number.
   */
  async findByRegistration(reg: string): Promise<Vehicle | null> {
    return this.getById(reg);
  }

  /**
   * Registers a new vehicle into the active Fleet Owner's business fleet.
   * POST /api/v1/vehicles
   */
  async create(data: Partial<Vehicle>): Promise<Vehicle> {
    const ownerBusinessId =
      data.ownerBusinessId || apiOwnerRepository.getActiveBusinessId();
    if (!ownerBusinessId) {
      throw new ValidationError(
        'Vehicle',
        'Active business context is required to register a vehicle.',
        {
          ownerBusinessId: 'Missing active business ID',
        },
      );
    }

    const registrationNumber = (data.registrationNumber || '')
      .trim()
      .toUpperCase();
    if (!registrationNumber || registrationNumber.length < 5) {
      throw new ValidationError(
        'Vehicle',
        'Valid registration number is required (min 5 characters).',
        {
          registrationNumber: 'Invalid registration number',
        },
      );
    }

    if (
      data.maxCargoLengthM == null ||
      !Number.isFinite(data.maxCargoLengthM) ||
      data.maxCargoLengthM <= 0
    )
      throw new ValidationError(
        'Vehicle',
        'Declare actual usable cargo length in metres before registration.',
        { maxCargoLengthM: 'Actual usable cargo length is required.' },
      );

    const payloadKg =
      data.capacity?.payloadKg ||
      (data.capacity?.payloadTonnes
        ? Math.round(data.capacity.payloadTonnes * 1000)
        : 10000);
    const volumeM3 = data.capacity?.volumeM3 || 30;
    const packageCapacity = data.capacity?.packageCapacity || 200;

    // Send backend contract fields
    const payload: CreateFleetVehicleRequest = {
      ownerBusinessId,
      registrationNumber,
      bodyType: data.bodyType || 'CLOSED_CONTAINER',
      ...(data.vehicleModelId ? { vehicleModelId: data.vehicleModelId } : {}),
      ...(data.bodyTypeCode ? { bodyTypeCode: data.bodyTypeCode } : {}),
      ...(data.fuelType ? { fuelType: data.fuelType } : {}),
      payloadKg,
      volumeM3,
      packageCapacity,
      maxCargoLengthM: data.maxCargoLengthM,
    };

    const res = await httpClient.post<FleetVehicleRecord>(
      '/api/v1/vehicles',
      payload,
    );
    return mapVehicleFromDb(res);
  }

  /**
   * Retired compatibility adapter; always rejects self-approval.
   * POST /api/v1/vehicles/:vehicleId/demo-verification
   */
  async triggerDemoVerification(vehicleId: string): Promise<Vehicle> {
    void vehicleId;
    throw new ValidationError(
      'Vehicle',
      `Only an independent ${BRAND_CONFIG.name} Admin can approve Vehicle verification.`,
    );
  }

  /**
   * Updates an existing vehicle record.
   * PATCH /api/v1/vehicles/:vehicleId
   */
  async update(id: string, data: FleetVehicleUpdate): Promise<Vehicle> {
    const payload: UpdateFleetVehicleRequest = {
      ...(data.bodyType ? { bodyType: data.bodyType } : {}),
      ...(data.bodyTypeCode !== undefined
        ? { bodyTypeCode: data.bodyTypeCode }
        : {}),
      ...(data.fuelType !== undefined ? { fuelType: data.fuelType } : {}),
      ...(data.capacity?.payloadKg
        ? { payloadKg: data.capacity.payloadKg }
        : data.capacity?.payloadTonnes
          ? { payloadKg: Math.round(data.capacity.payloadTonnes * 1000) }
          : {}),
      ...(data.capacity?.volumeM3 ? { volumeM3: data.capacity.volumeM3 } : {}),
      ...(data.capacity?.packageCapacity
        ? { packageCapacity: data.capacity.packageCapacity }
        : {}),
      ...(data.vehicleModelId !== undefined
        ? { vehicleModelId: data.vehicleModelId }
        : {}),
      ...(data.refrigerated !== undefined
        ? { refrigerated: data.refrigerated }
        : {}),
      ...(data.hazmatPermitted !== undefined
        ? { hazmatPermitted: data.hazmatPermitted }
        : {}),
      ...(data.maxCargoLengthM !== undefined
        ? { maxCargoLengthM: data.maxCargoLengthM }
        : {}),
    };

    let updatedVehicle: Vehicle | null = null;

    if (Object.keys(payload).length > 0) {
      const res = await httpClient.patch<FleetVehicleRecord>(
        `/api/v1/vehicles/${encodeURIComponent(id)}`,
        payload,
      );
      if (!res?.id) throw new Error('Invalid vehicle update response.');
      updatedVehicle = mapVehicleFromDb(res);
    }

    if (
      data.status &&
      (data.status === 'AVAILABLE' ||
        data.status === 'MAINTENANCE' ||
        data.status === 'UNAVAILABLE')
    ) {
      updatedVehicle = await this.updateAvailability(id, data.status);
    }

    if (!updatedVehicle) {
      throw new ValidationError(
        'Vehicle',
        'These vehicle changes are unavailable in connected mode.',
      );
    }
    return updatedVehicle;
  }

  /**
   * Updates operational availability status of a vehicle.
   * Calls dedicated endpoint: PATCH /api/v1/vehicles/:vehicleId/availability
   * Backend accepts { status: 'AVAILABLE' | 'UNAVAILABLE' | 'MAINTENANCE' }
   */
  async updateAvailability(
    id: string,
    status: VehicleAvailabilityStatus,
  ): Promise<Vehicle> {
    if (!id) {
      throw new ValidationError(
        'Vehicle',
        'Vehicle ID is required to update availability.',
      );
    }

    let backendStatus: 'AVAILABLE' | 'UNAVAILABLE' | 'MAINTENANCE' =
      'AVAILABLE';
    if (status === 'MAINTENANCE') {
      backendStatus = 'MAINTENANCE';
    } else if (status === 'UNAVAILABLE' || status === 'ON_ASSIGNMENT') {
      backendStatus = 'UNAVAILABLE';
    }

    const payload: UpdateFleetVehicleAvailabilityRequest = {
      status: backendStatus,
    };
    const res = await httpClient.patch<FleetVehicleRecord>(
      `/api/v1/vehicles/${encodeURIComponent(id)}/availability`,
      payload,
    );
    return mapVehicleFromDb(res);
  }

  /**
   * Removes a vehicle from the fleet (soft-archives).
   * DELETE /api/v1/vehicles/:vehicleId
   */
  async delete(id: string): Promise<boolean> {
    await httpClient.delete(`/api/v1/vehicles/${encodeURIComponent(id)}`);
    return true;
  }

  /**
   * Fetch active vehicle models from reference catalogue.
   * GET /api/v1/reference/vehicle-models
   */
  async getReferenceVehicleModels(): Promise<FleetVehicleModelReference[]> {
    try {
      const list = await httpClient.get<FleetVehicleModelReference[]>(
        '/api/v1/reference/vehicle-models',
      );
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  /**
   * Fetch active vehicle categories from reference catalogue.
   * GET /api/v1/reference/vehicle-categories
   */
  async getReferenceVehicleCategories(): Promise<
    FleetVehicleCategoryReference[]
  > {
    try {
      const list = await httpClient.get<FleetVehicleCategoryReference[]>(
        '/api/v1/reference/vehicle-categories',
      );
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  /**
   * Client-side capacity eligibility evaluation directly against fetched vehicles.
   */
  async checkEligibility(params: {
    requiredPayloadTonnes: number;
    requiredVolumeM3: number;
  }): Promise<VehicleEligibilityResult[]> {
    const vehicles = await this.getAll();
    return vehicles.map((v) => {
      const reasons: string[] = [];
      if (v.verificationStatus !== 'VERIFIED') {
        reasons.push(`Verification pending (${v.verificationStatus})`);
      }
      if (v.status !== 'AVAILABLE') {
        reasons.push(
          v.status === 'ON_ASSIGNMENT'
            ? `Active on trip ${v.activeTripRef || ''}`
            : `Status is ${v.status}`,
        );
      }
      if (v.capacity.payloadTonnes < params.requiredPayloadTonnes) {
        reasons.push(
          `Payload capacity ${v.capacity.payloadTonnes}t < required ${params.requiredPayloadTonnes}t`,
        );
      }
      if (v.capacity.volumeM3 < params.requiredVolumeM3) {
        reasons.push(
          `Volumetric capacity ${v.capacity.volumeM3}m³ < required ${params.requiredVolumeM3}m³`,
        );
      }
      return {
        vehicle: v,
        isEligible: reasons.length === 0,
        weightEligible:
          v.capacity.payloadTonnes >= params.requiredPayloadTonnes,
        volumeEligible: v.capacity.volumeM3 >= params.requiredVolumeM3,
        reasons,
      };
    });
  }

  /**
   * Custom filter query against fleet vehicles.
   */
  async query(filter: (item: Vehicle) => boolean): Promise<Vehicle[]> {
    const all = await this.getAll();
    return all.filter(filter);
  }
}

export const apiVehicleRepository = new ApiVehicleRepository();
