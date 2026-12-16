import { httpClient } from '../client/httpClient';
import { TransportRequest } from '@/models';
import {
  mapTransportRequestFromDb,
  mapTransportRequestToDb,
} from '../mappers/transportRequest.mapper';
import {
  EntityNotFoundError,
  InvalidOperationError,
} from '@/repositories/errors';
import { apiOwnerRepository } from './apiOwner.repository';
import { ApiError } from '../client/apiError';

export class ApiTransportRequestRepository {
  async getAll(): Promise<TransportRequest[]> {
    const businessId = apiOwnerRepository.getActiveBusinessId();
    if (!businessId) {
      throw new InvalidOperationError(
        'TransportRequest',
        'list',
        'Active fleet business is required.',
      );
    }

    const list = await httpClient.get<any[]>('/api/v1/transport-requests', {
      params: { businessId },
    });
    if (!Array.isArray(list))
      throw new Error('Invalid transport request list response.');
    if (apiOwnerRepository.getActiveBusinessId() !== businessId)
      throw new Error('Fleet business changed.');
    if (
      list.some(
        (row) =>
          (row.owner_business_id || row.ownerBusinessId) &&
          (row.owner_business_id || row.ownerBusinessId) !== businessId,
      )
    )
      throw new Error('Transport request roster scope could not be confirmed.');
    return list.map(mapTransportRequestFromDb);
  }

  async getById(id: string): Promise<TransportRequest | null> {
    try {
      const data = await httpClient.get<any>(
        `/api/v1/transport-requests/${encodeURIComponent(id)}`,
      );
      return data ? mapTransportRequestFromDb(data) : null;
    } catch (error) {
      if (!(error instanceof ApiError) || ![400, 404].includes(error.status))
        throw error;
      const all = await this.getAll();
      return all.find((r) => r.id === id || r.publicRef === id) || null;
    }
  }

  async getByIdOrFail(id: string): Promise<TransportRequest> {
    const item = await this.getById(id);
    if (!item) {
      throw new EntityNotFoundError('TransportRequest', id);
    }
    return item;
  }

  async query(
    filter: (item: TransportRequest) => boolean,
  ): Promise<TransportRequest[]> {
    const all = await this.getAll();
    return all.filter(filter);
  }

  async create(data: Partial<TransportRequest>): Promise<TransportRequest> {
    const payload = mapTransportRequestToDb(data);
    const created = await httpClient.post<any>(
      '/api/v1/transport-requests',
      payload,
    );
    return mapTransportRequestFromDb(created);
  }

  async update(
    _id: string,
    _data: Partial<TransportRequest>,
  ): Promise<TransportRequest> {
    throw new InvalidOperationError(
      'TransportRequest',
      'update',
      'Editing transport requests is unavailable in connected mode.',
    );
  }

  async delete(id: string): Promise<boolean> {
    await httpClient.delete(
      `/api/v1/transport-requests/${encodeURIComponent(id)}`,
    );
    return true;
  }

  /**
   * Accepts an incoming transport request via POST /api/v1/transport-requests/:id/accept.
   * Planning is a separate explicit flow; acceptance never invents trip windows.
   */
  async accept(id: string): Promise<TransportRequest> {
    const businessId = apiOwnerRepository.getActiveBusinessId();
    const existing = await this.getByIdOrFail(id);
    if (
      !businessId ||
      apiOwnerRepository.getActiveBusinessId() !== businessId ||
      (existing.ownerBusinessId && existing.ownerBusinessId !== businessId)
    )
      throw new Error('Transport request business changed.');
    if (existing.status === 'REJECTED') {
      throw new InvalidOperationError(
        'TransportRequest',
        'accept',
        'Cannot accept a request that has already been rejected.',
      );
    }

    const fleetBusinessId = businessId;
    // The API claims and accepts the request atomically.
    const acceptResponse = await httpClient.post<any>(
      `/api/v1/transport-requests/${encodeURIComponent(id)}/accept`,
      { fleetBusinessId },
    );
    if (
      acceptResponse?.id !== id ||
      acceptResponse.owner_business_id !== businessId ||
      acceptResponse.status !== 'ACCEPTED'
    ) {
      throw new Error('Invalid transport request acceptance response.');
    }

    return mapTransportRequestFromDb(acceptResponse);
  }

  /**
   * Rejects a transport request with reason.
   * Note: Backend schema requires reason string of min 3, max 500 characters.
   */
  async reject(id: string, reason?: string): Promise<TransportRequest> {
    const businessId = apiOwnerRepository.getActiveBusinessId();
    const existing = await this.getByIdOrFail(id);
    if (
      !businessId ||
      apiOwnerRepository.getActiveBusinessId() !== businessId ||
      (existing.ownerBusinessId && existing.ownerBusinessId !== businessId)
    )
      throw new Error('Transport request business changed.');
    if (existing.status === 'ACCEPTED') {
      throw new InvalidOperationError(
        'TransportRequest',
        'reject',
        'Cannot reject a request that is already accepted and scheduled.',
      );
    }

    if (existing.ownerBusinessId !== businessId)
      throw new Error('Unclaimed requests cannot be declined.');
    const finalReason = reason?.trim();
    if (!finalReason || finalReason.length < 3 || finalReason.length > 500) {
      throw new InvalidOperationError(
        'TransportRequest',
        'reject',
        'A rejection reason of 3 to 500 characters is required.',
      );
    }

    const updated = await httpClient.post<any>(
      `/api/v1/transport-requests/${encodeURIComponent(id)}/reject`,
      { reason: finalReason },
    );
    if (
      updated?.id !== id ||
      updated.owner_business_id !== businessId ||
      updated.status !== 'REJECTED'
    ) {
      throw new Error('Invalid transport request rejection response.');
    }
    return mapTransportRequestFromDb(updated);
  }
}

export const apiTransportRequestRepository =
  new ApiTransportRequestRepository();
