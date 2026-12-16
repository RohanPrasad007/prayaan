import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { httpClient } from '@/api/client/httpClient';
import { ApiTransportRequestRepository } from '@/api/repositories/apiTransportRequest.repository';
import { ApiError } from '@/api/client/apiError';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';

const requestId = '550e8400-e29b-41d4-a716-446655440000';

beforeEach(() =>
  vi
    .spyOn(apiOwnerRepository, 'getActiveBusinessId')
    .mockReturnValue(requestId),
);
afterEach(() => vi.restoreAllMocks());

describe('connected transport request decisions', () => {
  it('does not turn a failed detail or list read into not found or an empty inbox', async () => {
    const repository = new ApiTransportRequestRepository();
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
      requestId,
    );
    const get = vi
      .spyOn(httpClient, 'get')
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce(new ApiError({ status: 404, message: 'Missing' }))
      .mockRejectedValueOnce(new Error('list unavailable'));

    await expect(repository.getById(requestId)).rejects.toThrow('offline');
    await expect(repository.getById(requestId)).rejects.toThrow(
      'list unavailable',
    );
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('does not claim acceptance after an API failure', async () => {
    const repository = new ApiTransportRequestRepository();
    vi.spyOn(repository, 'getByIdOrFail').mockResolvedValue({
      id: requestId,
      status: 'NEW',
      ownerBusinessId: requestId,
    } as never);
    const post = vi
      .spyOn(httpClient, 'post')
      .mockRejectedValue(new Error('accept failed'));
    await expect(repository.accept(requestId)).rejects.toThrow('accept failed');
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('returns server-confirmed acceptance and rejection only', async () => {
    const repository = new ApiTransportRequestRepository();
    vi.spyOn(repository, 'getByIdOrFail').mockResolvedValue({
      id: requestId,
      status: 'NEW',
      ownerBusinessId: requestId,
    } as never);
    const post = vi
      .spyOn(httpClient, 'post')
      .mockResolvedValueOnce({
        id: requestId,
        owner_business_id: requestId,
        consignment_id: requestId,
        created_at: '2026-12-04T08:00:00Z',
        status: 'ACCEPTED',
        planningState: 'NOT_READY',
      })
      .mockResolvedValueOnce({
        id: requestId,
        owner_business_id: requestId,
        consignment_id: requestId,
        created_at: '2026-12-04T08:00:00Z',
        status: 'REJECTED',
        rejection_reason: 'No capacity',
      });
    expect((await repository.accept(requestId)).status).toBe('ACCEPTED');
    expect((await repository.reject(requestId, 'No capacity')).status).toBe(
      'REJECTED',
    );
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('surfaces missing reject endpoints and rejects unsupported edits', async () => {
    const repository = new ApiTransportRequestRepository();
    vi.spyOn(repository, 'getByIdOrFail').mockResolvedValue({
      id: requestId,
      status: 'NEW',
      ownerBusinessId: requestId,
    } as never);
    vi.spyOn(httpClient, 'post').mockRejectedValue(
      Object.assign(new Error('not found'), { status: 404 }),
    );
    await expect(
      repository.reject(requestId, 'No capacity'),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      repository.update(requestId, { status: 'ACCEPTED' }),
    ).rejects.toThrow('unavailable in connected mode');
  });
});
