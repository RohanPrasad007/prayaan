import { expect, it, afterEach, vi } from 'vitest';
import { mapTransportRequestFromDb } from '@/api/mappers/transportRequest.mapper';
import { ApiTransportRequestRepository } from '@/api/repositories/apiTransportRequest.repository';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient } from '@/api/client/httpClient';
import { stage, actionable, prioritize } from './queue';
const raw = {
  id: 'request',
  owner_business_id: 'fleet',
  status: 'OPEN',
  consignment_id: 'cargo',
  created_at: '2026-12-14T00:00:00Z',
  weight_kg: 12345,
  volume_m3: 32.75,
};
afterEach(() => vi.restoreAllMocks());
it('prioritizes actionable records then newest without mutating the source', () => {
  const rows = [
    mapTransportRequestFromDb({
      ...raw,
      id: 'closed',
      status: 'CANCELLED',
      created_at: '2026-12-15T00:00:00Z',
    }),
    mapTransportRequestFromDb({
      ...raw,
      id: 'older',
      created_at: '2026-12-13T00:00:00Z',
    }),
    mapTransportRequestFromDb(raw),
  ];
  expect(prioritize(rows, 'fleet').map((r) => r.id)).toEqual([
    'request',
    'older',
    'closed',
  ]);
  expect(rows[0].id).toBe('closed');
});
it('keeps exact cargo and treats absent ownership/state as unknown instead of expired or actionable', () => {
  const row = mapTransportRequestFromDb(raw);
  expect(row.cargo.weightTonnes).toBe(12.345);
  expect(row.cargo.weightKg).toBe(12345);
  expect(actionable({ ...row, ownerBusinessId: 'another' }, 'fleet')).toBe(
    false,
  );
  const unknown = mapTransportRequestFromDb({
    ...raw,
    status: undefined,
    owner_business_id: undefined,
  });
  expect(stage(unknown)).toBe('UNKNOWN');
  expect(actionable(unknown, 'fleet')).toBe(false);
  expect(actionable({ ...row, ownershipKnown: false }, 'fleet')).toBe(false);
});
it('accepts only the exact request and never invents/initializes trip windows', async () => {
  vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue('fleet');
  vi.spyOn(httpClient, 'get').mockResolvedValue(raw);
  const post = vi.spyOn(httpClient, 'post').mockResolvedValue({
    ...raw,
    status: 'ACCEPTED',
    planningState: 'READY_TO_PLAN',
  });
  const saved = await new ApiTransportRequestRepository().accept('request');
  expect(saved.status).toBe('ACCEPTED');
  expect(post).toHaveBeenCalledExactlyOnceWith(
    '/api/v1/transport-requests/request/accept',
    { fleetBusinessId: 'fleet' },
  );
});
it('blocks follow-up writes if business changes during preflight and rejects malformed acceptance confirmation', async () => {
  const scope = vi
    .spyOn(apiOwnerRepository, 'getActiveBusinessId')
    .mockReturnValue('fleet');
  vi.spyOn(httpClient, 'get').mockImplementation(async () => {
    scope.mockReturnValue('another');
    return raw as never;
  });
  const post = vi.spyOn(httpClient, 'post');
  await expect(
    new ApiTransportRequestRepository().accept('request'),
  ).rejects.toThrow('business changed');
  expect(post).not.toHaveBeenCalled();
  scope.mockReturnValue('fleet');
  vi.mocked(httpClient.get).mockResolvedValue(raw as never);
  post.mockResolvedValue({ ...raw, id: 'other', status: 'ACCEPTED' });
  await expect(
    new ApiTransportRequestRepository().accept('request'),
  ).rejects.toThrow('acceptance response');
});
it('does not decline an unclaimed request and rejects foreign roster data', async () => {
  vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue('fleet');
  vi.spyOn(httpClient, 'get')
    .mockResolvedValueOnce({ ...raw, owner_business_id: null })
    .mockResolvedValueOnce([{ ...raw, owner_business_id: 'foreign' }]);
  const post = vi.spyOn(httpClient, 'post');
  const repo = new ApiTransportRequestRepository();
  await expect(repo.reject('request', 'Cannot carry')).rejects.toThrow(
    'Unclaimed',
  );
  expect(post).not.toHaveBeenCalled();
  await expect(repo.getAll()).rejects.toThrow('scope');
});
