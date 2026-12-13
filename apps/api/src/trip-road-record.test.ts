import { expect, it } from 'vitest';
import { printableBookedGate, tripRoadRecord } from './trip-road-record.js';
const road = {
  sequence: 0,
  source: 'ROAD_PROVIDER',
  distance_m: 12345,
  duration_seconds: 1200,
  road_provider: 'GEOAPIFY',
  road_profile: 'drive',
  road_observed_at: new Date('2026-12-10T10:00:00Z'),
  route_version: 2,
};
it('prints saved road provenance and exact totals without recomputing history', () => {
  expect(tripRoadRecord([road], 3)).toMatchObject({
    status: 'AVAILABLE',
    tripVersion: 3,
    distanceM: 12345,
    legs: [{ observedAt: '2026-12-10T10:00:00.000Z', routeVersion: 2 }],
  });
});
it('does not aggregate legacy, missing, non-finite or unknown-provider distance', () => {
  for (const invalid of [
    { ...road, source: 'DEMO' },
    { ...road, distance_m: NaN },
    { ...road, road_provider: 'UNKNOWN' },
    { ...road, road_observed_at: 'invalid' },
  ])
    expect(tripRoadRecord([road, invalid], 3)).toMatchObject({
      status: 'INCOMPLETE',
      distanceM: null,
    });
  expect(tripRoadRecord([], 1).distanceM).toBeNull();
});
it('distinguishes same-PIN gates and records incomplete provenance honestly', () => {
  expect(
    printableBookedGate({
      address: 'Gate A',
      pincode: '302001',
      sourceLocationId: 'a',
      sourceLocationVersion: 2,
      confirmationStatus: 'USER_CONFIRMED',
      latitude: 26.9,
      longitude: 75.8,
    }),
  ).toContain('gate a v2');
  expect(
    printableBookedGate({ address: 'Gate B', pincode: '302001' }),
  ).toContain('legacy vunknown');
  expect(printableBookedGate(null)).toContain('Address incomplete');
});
