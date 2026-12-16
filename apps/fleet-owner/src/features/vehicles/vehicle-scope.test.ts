import { afterEach, expect, it, vi } from 'vitest';
import { ApiVehicleRepository } from '@/api/repositories/apiVehicle.repository';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient } from '@/api/client/httpClient';
import { ApiError } from '@/api/client/apiError';
import { mapVehicleFromDb } from '@/api/mappers/vehicle.mapper';
const id = '55555555-5555-4555-8555-555555555555';
afterEach(() => vi.restoreAllMocks());
it('rejects another Fleet row and a late roster response after business changes', async () => {
  const repo = new ApiVehicleRepository();
  const owner = vi
    .spyOn(apiOwnerRepository, 'getActiveBusinessId')
    .mockReturnValue('business-a');
  vi.spyOn(httpClient, 'get').mockResolvedValue([
    { id, owner_business_id: 'business-b' },
  ]);
  await expect(repo.getAll()).rejects.toThrow('selected Fleet business');
  vi.mocked(httpClient.get).mockResolvedValue([
    { id, owner_business_id: 'business-a' },
  ]);
  owner.mockReturnValueOnce('business-a').mockReturnValue('business-b');
  await expect(repo.getAll()).rejects.toThrow('Fleet business changed');
});
it('a forbidden authoritative detail read cannot silently fall back to a roster record', async () => {
  vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
    'business-a',
  );
  const get = vi.spyOn(httpClient, 'get').mockRejectedValue(
    new ApiError({
      status: 403,
      code: 'FORBIDDEN',
      message: 'private denied source',
    }),
  );
  await expect(new ApiVehicleRepository().getById(id, true)).rejects.toThrow();
  expect(get).toHaveBeenCalledTimes(1);
});
it('does not manufacture model, closed body, category or registration time for an incomplete record', () => {
  const row = mapVehicleFromDb({
    id,
    registration_number: 'OriginalPlate',
  } as any);
  expect(row.createdAt).toBe('');
  expect(row.makeModel).toBe('');
  expect(row.bodyType).toBe('');
  expect(row.categoryName).toBe('');
  expect(row.maxCargoLengthM).toBeNull();
});
