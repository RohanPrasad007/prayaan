import { afterEach, expect, it, vi } from 'vitest';
import { ApiVehicleRepository } from '@/api/repositories/apiVehicle.repository';
import { httpClient } from '@/api/client/httpClient';
const id = '911bbefb-9b0e-4972-887a-9ed5c10545d1';
const row = {
  id,
  owner_business_id: 'fleet',
  registration_number: 'MH04QA2001',
  payload_kg: '19000',
  volume_m3: '58',
  max_cargo_length_m: null,
  specificationEditLocked: true,
  missingLengthCompletionAvailable: true,
};
afterEach(() => vi.restoreAllMocks());
function setup() {
  const repo = new ApiVehicleRepository();
  vi.spyOn(repo, 'getAll').mockResolvedValue([
    { id, ownerBusinessId: 'fleet', registrationNumber: 'MH04QA2001' },
  ] as never);
  return repo;
}
it('resolves registration then loads authoritative edit flags from the UUID detail endpoint', async () => {
  const repo = setup();
  const get = vi.spyOn(httpClient, 'get').mockResolvedValue(row);
  expect(await repo.getById('MH04QA2001', true)).toMatchObject({
    specificationEditLocked: true,
    missingLengthCompletionAvailable: true,
  });
  expect(get).toHaveBeenCalledWith(`/api/v1/vehicles/${id}`);
});
it('does not fall back to an unlocked roster row when UUID detail fails', async () => {
  const repo = setup();
  vi.spyOn(httpClient, 'get').mockRejectedValue(Error('Offline'));
  await expect(repo.getById(id, true)).rejects.toThrow('Offline');
  expect(repo.getAll).not.toHaveBeenCalled();
});
it('refuses foreign or mismatched detail after resolving a registration', async () => {
  const repo = setup();
  vi.spyOn(httpClient, 'get').mockResolvedValue({
    ...row,
    owner_business_id: 'other',
  });
  await expect(repo.getById('MH04QA2001', true)).rejects.toThrow(
    'did not match',
  );
});
