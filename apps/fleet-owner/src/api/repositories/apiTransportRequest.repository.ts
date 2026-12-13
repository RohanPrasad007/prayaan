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
   * If planningState is READY_TO_PLAN, optionally triggers planned trip initialization via POST /api/v1/trips.
   */
  async accept(id: string): Promise<TransportRequest> {
    const existing = await this.getByIdOrFail(id);
    if (existing.status === 'REJECTED') {
      throw new InvalidOperationError(
        'TransportRequest',
        'accept',
        'Cannot accept a request that has already been rejected.',
      );
    }

    const fleetBusinessId =
      apiOwnerRepository.getActiveBusinessId() || undefined;
    // The API claims and accepts the request atomically.
    const acceptResponse = await httpClient.post<any>(
      `/api/v1/transport-requests/${encodeURIComponent(id)}/accept`,
      { fleetBusinessId },
    );
    if (!acceptResponse?.id || acceptResponse.status !== 'ACCEPTED') {
      throw new Error('Invalid transport request acceptance response.');
    }

    // If backend reports consignment is READY_TO_PLAN, attempt planned trip initialization
    if (acceptResponse?.planningState === 'READY_TO_PLAN') {
      try {
        await httpClient.post<any>('/api/v1/trips', {
          requestId: id,
          fleetBusinessId,
          plannedStartAt:
            existing.origin?.windowStart || new Date().toISOString(),
          plannedEndAt:
            existing.destination?.windowStart ||
            new Date(Date.now() + 24 * 3600000).toISOString(),
        });
      } catch {
        // Trip creation can also occur during vehicle/driver allocation
      }
    }
    return mapTransportRequestFromDb(acceptResponse);
  }

  /**
   * Rejects a transport request with reason.
   * Note: Backend schema requires reason string of min 3, max 500 characters.
   */
  async reject(id: string, reason?: string): Promise<TransportRequest> {
    const existing = await this.getByIdOrFail(id);
    if (existing.status === 'ACCEPTED') {
      throw new InvalidOperationError(
        'TransportRequest',
        'reject',
        'Cannot reject a request that is already accepted and scheduled.',
      );
    }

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
    if (!updated?.id || updated.status !== 'REJECTED') {
      throw new Error('Invalid transport request rejection response.');
    }
    return mapTransportRequestFromDb(updated);
  }
}

export const apiTransportRequestRepository =
  new ApiTransportRequestRepository();
