import type { PoolClient } from 'pg';
import { expect, it } from 'vitest';
import { assertStoredTripRouteMatchesBookings } from './stored-trip-route.js';

const booked = [
  {
    id: 'cargo',
    origin: { city: 'Mumbai' },
    destination: { city: 'Navi Mumbai' },
  },
];
const stops = [
  { id: 'pickup', sequence: 0, kind: 'PICKUP', address: { city: 'Mumbai' } },
  { id: 'drop', sequence: 1, kind: 'DROP', address: { city: 'Navi Mumbai' } },
];
const legs = [
  { id: 'leg', sequence: 0, from_stop_id: 'pickup', to_stop_id: 'drop' },
];
const members = [{ leg_id: 'leg', consignment_id: 'cargo' }];

function routeClient(rows: readonly unknown[][]): PoolClient {
  let index = 0;
  return {
    query: async () => ({ rows: rows[index++] }),
  } as unknown as PoolClient;
}

it('accepts a stored route whose leg and stops match booked cargo', async () => {
  await expect(
    assertStoredTripRouteMatchesBookings(
      routeClient([stops, legs, booked, members]),
      'trip',
    ),
  ).resolves.toBeUndefined();
});

it('rejects legacy stored stops that contradict the booking', async () => {
  const wrong = stops.map((stop) => ({
    ...stop,
    address: { city: stop.kind === 'PICKUP' ? 'Delhi' : 'Jaipur' },
  }));
  await expect(
    assertStoredTripRouteMatchesBookings(
      routeClient([wrong, legs, booked, members]),
      'trip',
    ),
  ).rejects.toMatchObject({ code: 'ROUTE_BOOKING_MISMATCH' });
});

it('rejects incomplete or nonadjacent stored legs', async () => {
  await expect(
    assertStoredTripRouteMatchesBookings(
      routeClient([stops, [{ ...legs[0], to_stop_id: 'foreign-stop' }]]),
      'trip',
    ),
  ).rejects.toMatchObject({ code: 'ROUTE_INCOMPLETE' });
});
