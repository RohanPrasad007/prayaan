import { onTripAvailabilityReason } from '@/services/driverAvailabilityReason';
import { BRAND_CONFIG } from '@/config/brand';
import { httpClient } from '../client/httpClient';
import {
  Driver,
  DriverAvailabilityStatus,
  DriverEligibilityResult,
  DriverKycStatus,
} from '@/models';
import { mapDriverFromDb } from '../mappers/driver.mapper';
import { EntityNotFoundError, ValidationError } from '@/repositories/errors';
import { apiOwnerRepository } from './apiOwner.repository';
import { ApiError } from '../client/apiError';

export interface CreateDriverInput {
  fullName: string;
  phoneNumber?: string;
  phoneE164?: string;
  email?: string;
  ownerBusinessId?: string;
  licenseNumber?: string;
}

function normalizeIndianPhone(phone: string): string {
  const trimmed = (phone || '').trim();
  if (trimmed.startsWith('+')) {
    return `+${trimmed.slice(1).replace(/\D/g, '')}`;
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return `+91${digits}`;
}

export class ApiDriverRepository {
  /**
   * Retrieves all fleet drivers for the active owner business.
   * GET /api/v1/drivers?businessId=<businessId>
   */
  async getAll(): Promise<Driver[]> {
    const businessId = apiOwnerRepository.getActiveBusinessId();
    if (!businessId) {
      throw new ValidationError(
        'Driver',
        'Active business context is required to fetch fleet drivers.',
      );
    }
    const list = await httpClient.get<any[]>('/api/v1/drivers', {
      params: { businessId },
    });
    if (!Array.isArray(list))
      throw new Error('Invalid fleet driver list response.');
    if (apiOwnerRepository.getActiveBusinessId() !== businessId)
      throw new Error('Fleet business changed.');
    if (
      list.some(
        (row) =>
          !row?.id ||
          ((row.owner_business_id || row.ownerBusinessId) &&
            (row.owner_business_id || row.ownerBusinessId) !== businessId),
      )
    )
      throw new Error('Driver roster scope could not be confirmed.');
    return list.map((row) =>
      mapDriverFromDb({
        ...row,
        owner_business_id:
          row.owner_business_id || row.ownerBusinessId || businessId,
      }),
    );
  }

  /**
   * Retrieves a driver by ID from the active fleet.
   */
  async getById(id: string): Promise<Driver | null> {
    if (!id) return null;
    const businessId = apiOwnerRepository.getActiveBusinessId();
    if (!businessId) throw new Error('Active Fleet business required.');
    try {
      const data = await httpClient.get<any>(
        `/api/v1/drivers/${encodeURIComponent(id)}`,
      );
      if (apiOwnerRepository.getActiveBusinessId() !== businessId)
        throw new Error('Fleet business changed.');
      if (!data) return null;
      if (
        data.id !== id ||
        (data.owner_business_id || data.ownerBusinessId) !== businessId
      )
        throw new Error(
          'Driver profile identity or business could not be confirmed.',
        );
      return mapDriverFromDb(data);
    } catch (error) {
      if (!(error instanceof ApiError) || ![400, 404].includes(error.status))
        throw error;
      // Public references are resolved against the active roster.
      const all = await this.getAll();
      return all.find((d) => d.id === id || d.publicRef === id) || null;
    }
  }

  /**
   * Retrieves a driver by ID or throws EntityNotFoundError.
   */
  async getByIdOrFail(id: string): Promise<Driver> {
    const item = await this.getById(id);
    if (!item) {
      throw new EntityNotFoundError('Driver', id);
    }
    return item;
  }

  async query(filter: (item: Driver) => boolean): Promise<Driver[]> {
    const all = await this.getAll();
    return all.filter(filter);
  }

  /**
   * Registers a new fleet driver.
   * POST /api/v1/drivers
   * Body: { ownerBusinessId, fullName, phoneNumber, email }
   */
  async create(data: CreateDriverInput | Partial<Driver>): Promise<Driver> {
    if (!data.fullName || data.fullName.trim().length < 2) {
      throw new ValidationError(
        'Driver',
        'Valid driver full name is required (min 2 characters).',
        {
          fullName: 'Invalid driver full name',
        },
      );
    }

    const rawPhone = ((data as any).phoneNumber || data.phoneE164 || '').trim();
    if (!rawPhone) {
      throw new ValidationError('Driver', 'Driver phone number is required.', {
        phoneNumber: 'Phone number is required',
      });
    }

    const normalizedPhone = normalizeIndianPhone(rawPhone);
    const digitsOnly = normalizedPhone.replace(/\D/g, '');
    if (digitsOnly.length !== 12 || !digitsOnly.startsWith('91')) {
      throw new ValidationError(
        'Driver',
        'Please provide a valid 10-digit Indian phone number.',
        {
          phoneNumber: 'Invalid phone number format',
        },
      );
    }

    const rawEmail = ((data as any).email || '').trim();
    if (!rawEmail) {
      throw new ValidationError(
        'Driver',
        'Driver login email is required for mobile app login.',
        {
          email: 'Driver login email is required',
        },
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      throw new ValidationError(
        'Driver',
        'Please provide a valid driver login email address.',
        {
          email: 'Invalid email format',
        },
      );
    }

    const ownerBusinessId =
      data.ownerBusinessId || apiOwnerRepository.getActiveBusinessId();
    if (!ownerBusinessId) {
      throw new ValidationError(
        'Driver',
        'Active business context is required to register a driver.',
        {
          ownerBusinessId: 'Missing active business ID',
        },
      );
    }

    const payload = {
      ownerBusinessId,
      fullName: data.fullName.trim(),
      phoneNumber: normalizedPhone,
      email: rawEmail,
    };

    const res = await httpClient.post<any>('/api/v1/drivers', payload);
    return mapDriverFromDb(res);
  }

  /**
   * Alias for create - registers a new driver into the fleet
   */
  async createDriver(
    data: CreateDriverInput | Partial<Driver>,
  ): Promise<Driver> {
    return this.create(data);
  }

  /**
   * Assigns or unassigns a standing vehicle to a driver.
   * PATCH /api/v1/drivers/:driverId/standing-vehicle
   * Body: { vehicleId: string | null }
   */
  async assignStandingVehicle(
    driverId: string,
    vehicleId: string | null,
  ): Promise<any> {
    if (!driverId) {
      throw new ValidationError(
        'Driver',
        'Driver ID is required to assign standing vehicle.',
      );
    }
    const payload = {
      vehicleId: vehicleId && vehicleId !== 'NONE' ? vehicleId : null,
    };
    return await httpClient.patch<any>(
      `/api/v1/drivers/${encodeURIComponent(driverId)}/standing-vehicle`,
      payload,
    );
  }

  /**
   * Generates a 32-character mobile activation code for the driver.
   * POST /api/v1/drivers/:driverId/activation-code
   */
  async generateActivationCode(
    driverId: string,
  ): Promise<{ code: string; expiresInHours: number }> {
    if (!driverId) {
      throw new ValidationError(
        'Driver',
        'Driver ID is required to generate activation code.',
      );
    }
    const res = await httpClient.post<any>(
      `/api/v1/drivers/${encodeURIComponent(driverId)}/activation-code`,
    );
    const rawCode =
      res?.data?.code || res?.code || (typeof res === 'string' ? res : '');
    const code = String(rawCode).trim().toUpperCase();
    const expiresInHours =
      res?.data?.expiresInHours ?? res?.expiresInHours ?? Number.NaN;
    return {
      code,
      expiresInHours: Number(expiresInHours),
    };
  }

  /**
   * Updates driver login email before activation.
   * PATCH /api/v1/drivers/:driverId/email
   * Body: { email }
   */
  async updateDriverEmail(driverId: string, email: string): Promise<Driver> {
    if (!driverId) {
      throw new ValidationError(
        'Driver',
        'Driver ID is required to update email.',
      );
    }
    const cleanEmail = (email || '').trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new ValidationError(
        'Driver',
        'A valid email address is required.',
        {
          email: 'Invalid email address',
        },
      );
    }
    const res = await httpClient.patch<any>(
      `/api/v1/drivers/${encodeURIComponent(driverId)}/email`,
      { email: cleanEmail },
    );
    return mapDriverFromDb(res);
  }

  /**
   * Retired compatibility adapter: independent Admin approval is required.
   * POST /api/v1/drivers/:driverId/demo-kyc
   * Uses actual returned backend status without hardcoding.
   */
  async triggerDemoKyc(driverId: string): Promise<{
    kycStatus: DriverKycStatus;
    rawResponse: any;
    driver?: Driver;
  }> {
    void driverId;
    throw new ValidationError(
      'Driver',
      `Only an independent ${BRAND_CONFIG.name} Admin can approve Driver verification.`,
    );
  }

  /**
   * Fetches driver KYC documents with 5-minute signed review URLs.
   * GET /api/v1/drivers/:driverId/kyc-documents
   */
  async getDriverKycDocuments(driverId: string): Promise<any[]> {
    if (!driverId) {
      throw new ValidationError(
        'Driver',
        'Driver ID is required to fetch KYC documents.',
      );
    }
    const res = await httpClient.get<{ driverId: string; documents: any[] }>(
      `/api/v1/drivers/${encodeURIComponent(driverId)}/kyc-documents`,
    );
    if (res?.driverId !== driverId || !Array.isArray(res.documents)) {
      throw new Error('Invalid driver KYC documents response.');
    }
    return res.documents;
  }

  async update(id: string, data: Partial<Driver>): Promise<Driver> {
    const unsupported = Object.keys(data).filter(
      (field) => !['fullName', 'phoneE164', 'phoneNumber'].includes(field),
    );
    if (unsupported.length) {
      throw new ValidationError(
        'Driver',
        'These driver changes are unavailable in connected mode.',
      );
    }
    const payload: { fullName?: string; phoneNumber?: string } = {};
    if (data.fullName !== undefined) {
      if (data.fullName.trim().length < 2)
        throw new ValidationError('Driver', 'Valid driver name is required.');
      payload.fullName = data.fullName.trim();
    }
    const phone = data.phoneE164 || (data as any).phoneNumber;
    if (phone !== undefined) {
      const normalized = normalizeIndianPhone(phone);
      if (!/^\+91\d{10}$/.test(normalized))
        throw new ValidationError(
          'Driver',
          'Valid Indian phone number is required.',
        );
      payload.phoneNumber = normalized;
    }
    if (!Object.keys(payload).length)
      throw new ValidationError(
        'Driver',
        'No supported driver changes were supplied.',
      );
    const updated = await httpClient.patch<any>(
      `/api/v1/drivers/${encodeURIComponent(id)}`,
      payload,
    );
    if (updated?.id !== id) throw new Error('Invalid driver update response.');
    return mapDriverFromDb(updated);
  }

  async delete(id: string): Promise<boolean> {
    await httpClient.delete(`/api/v1/drivers/${encodeURIComponent(id)}`);
    return true;
  }

  /**
   * Evaluates driver eligibility client-side against current active drivers,
   * with fallback to server endpoint if present.
   */
  async checkEligibility(): Promise<DriverEligibilityResult[]> {
    try {
      const res = await httpClient.get<any[]>('/api/v1/drivers/eligibility');
      if (Array.isArray(res) && res.length > 0) {
        return res.map((item) => ({
          driver: mapDriverFromDb(item.driver || item),
          isEligible: Boolean(item.is_eligible ?? item.isEligible),
          reasons: Array.isArray(item.reasons) ? item.reasons : [],
        }));
      }
    } catch {
      // Fallback: evaluate eligibility against active roster
    }

    const drivers = await this.getAll();
    return drivers.map((d) => {
      const reasons: string[] = [];
      if (d.kycStatus !== 'VERIFIED') {
        reasons.push(
          d.kycStatus === 'UPLOADED_AWAITING_REVIEW'
            ? 'Uploaded — awaiting review (Not eligible)'
            : 'KYC unverified',
        );
      }
      if (d.status !== 'AVAILABLE') {
        reasons.push(
          d.status === 'ON_ASSIGNMENT'
            ? onTripAvailabilityReason(d.activeJobRef)
            : `Driver status is ${d.status}`,
        );
      }
      return {
        driver: d,
        isEligible: reasons.length === 0,
        reasons,
      };
    });
  }

  async updateStatus(
    id: string,
    status: DriverAvailabilityStatus,
  ): Promise<Driver> {
    return this.update(id, { status } as Partial<Driver>);
  }

  async updateKycStatus(
    id: string,
    kycStatus: DriverKycStatus,
  ): Promise<Driver> {
    return this.update(id, { kycStatus } as Partial<Driver>);
  }
}

export const apiDriverRepository = new ApiDriverRepository();
