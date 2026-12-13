import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiAssignmentRepository } from '@/api/repositories/apiAssignment.repository';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient } from '@/api/client/httpClient';

afterEach(() => vi.restoreAllMocks());

describe('connected assignment reads', () => {
  it('uses the supported business-scoped assignment list and resolves detail from it', async () => {
    const repository = new ApiAssignmentRepository();
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
      'business-1',
    );
    const get = vi
      .spyOn(httpClient, 'get')
      .mockResolvedValue([
        { id: 'assignment-1', trip_id: 'trip-1', driver_id: 'driver-1' },
      ]);

    await expect(repository.getById('assignment-1')).resolves.toMatchObject({
      id: 'assignment-1',
    });
    expect(get).toHaveBeenCalledWith('/api/v1/assignments', {
      params: { businessId: 'business-1' },
    });
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('propagates list failure and rejects malformed responses', async () => {
    const repository = new ApiAssignmentRepository();
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
      'business-1',
    );
    vi.spyOn(httpClient, 'get')
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(null);

    await expect(repository.getById('assignment-1')).rejects.toThrow('offline');
    await expect(repository.getAll()).rejects.toThrow(
      'Invalid assignment list response',
    );
  });

  it('loads a UUID assignment directly, beyond the first 100 list rows', async () => {
    const repository = new ApiAssignmentRepository();
    const id = '550e8400-e29b-41d4-a716-446655440000';
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
      'business-1',
    );
    const get = vi
      .spyOn(httpClient, 'get')
      .mockResolvedValue({ id, trip_id: 'trip-1', driver_id: 'driver-1' });

    await expect(repository.getById(id)).resolves.toMatchObject({ id });
    expect(get).toHaveBeenCalledWith(`/api/v1/assignments/${id}`, {
      params: { businessId: 'business-1' },
    });
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('enriches UUID assignment detail with real backend trip events from GET /api/v1/trips/:tripId', async () => {
    const repository = new ApiAssignmentRepository();
    const id = '550e8400-e29b-41d4-a716-446655440000';
    const tripId = '550e8400-e29b-41d4-a716-446655440099';
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
      'business-1',
    );
    const get = vi
      .spyOn(httpClient, 'get')
      .mockResolvedValueOnce({ id, trip_id: tripId, driver_id: 'driver-1' })
      .mockResolvedValueOnce({
        id: tripId,
        events: [
          {
            id: 'evt-10',
            trip_id: tripId,
            kind: 'PICKUP_CODE_VERIFIED',
            created_at: '2026-12-06T05:00:00.000Z',
          },
        ],
      });

    const assignment = await repository.getById(id);
    expect(get).toHaveBeenNthCalledWith(2, `/api/v1/trips/${tripId}`);
    expect(assignment?.milestones).toEqual([
      expect.objectContaining({
        id: 'evt-10',
        kind: 'PICKUP_CODE_VERIFIED',
        title: 'Pickup code verified',
        actualAt: '2026-12-06T05:00:00.000Z',
        status: 'COMPLETED',
      }),
    ]);
  });
});
