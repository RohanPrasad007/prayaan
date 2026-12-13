import { loadExplicitTrip } from './loadExplicitTrip';
import { createError, createSuccess } from '@/src/models/common';
import type { Trip } from '@/src/models';
it('preserves the exact selected record and verifies its consignment', async () => {
  const trip = {
    tripId: 'history-1',
    consignments: [{ id: 'cargo-1' }],
  } as Trip;
  const repository = { getTripById: jest.fn(async () => createSuccess(trip)) };
  await expect(
    loadExplicitTrip('history-1', 'cargo-1', repository),
  ).resolves.toBe(trip);
  await expect(
    loadExplicitTrip('history-1', 'other-cargo', repository),
  ).rejects.toThrow('not on this trip');
});
it('surfaces lookup failures and wrong trip responses instead of resolving active/history fallback', async () => {
  const repository = {
    getTripById: jest.fn(async () =>
      createError<Trip>('FORBIDDEN', 'Access denied', false),
    ),
  };
  await expect(
    loadExplicitTrip('trip-1', undefined, repository),
  ).rejects.toThrow('Access denied');
  const wrong = {
    getTripById: jest.fn(async () =>
      createSuccess({ tripId: 'trip-2' } as Trip),
    ),
  };
  await expect(loadExplicitTrip('trip-1', undefined, wrong)).rejects.toThrow(
    'unavailable',
  );
});
it('permits the normal no-selection entry without any lookup but rejects orphaned consignment links', async () => {
  const repository = { getTripById: jest.fn() };
  await expect(
    loadExplicitTrip(undefined, undefined, repository),
  ).resolves.toBeNull();
  await expect(
    loadExplicitTrip(undefined, 'cargo-1', repository),
  ).rejects.toThrow('no trip link');
  expect(repository.getTripById).not.toHaveBeenCalled();
});
