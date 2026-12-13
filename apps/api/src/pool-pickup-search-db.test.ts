import pg from 'pg';
import { beforeAll, afterAll, expect, it } from 'vitest';
import { config } from './config.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
import {
  assessPickupProximity,
  pickupSearchSubject,
} from './pool-pickup-search.js';
import type { RemainingStop } from './remaining-pool-plan.js';
let db: pg.Client;
beforeAll(async () => {
  assertIsolatedAdminFixture();
  db = new pg.Client({ connectionString: config.RUNTIME_DATABASE_URL });
  await db.connect();
  expect((await db.query('select current_user as role')).rows[0].role).toBe(
    'prayaan_api',
  );
});
afterAll(async () => {
  await db?.end();
});
const stops: RemainingStop[] = [10, 18, 26, 32].map((latitude, i) => ({
  id: `stop-${i}`,
  sequence: i,
  kind: i ? 'DROP' : 'PICKUP',
  address: { latitude, longitude: 72 },
  completed: i < 2,
  pickupConsignmentIds: [],
  dropConsignmentIds: [],
}));
const legs = stops.slice(1).map((s, i) => ({
  sequence: i,
  from_stop_id: stops[i]!.id,
  to_stop_id: s.id,
  source: 'ROAD_PROVIDER',
  road_provider: 'GEOAPIFY',
  road_profile: 'drive',
  road_observed_at: '2026-12-12T12:00:00Z',
  road_geometry: {
    type: 'LineString',
    coordinates: [
      [72, stops[i]!.address.latitude],
      [72, s.address.latitude],
    ],
  },
}));
it.each([
  [199999, true],
  [200000, true],
  [200001, false],
])(
  'uses the inclusive geodesic metre boundary %i',
  async (distance, inside) => {
    const origin = (
      await db.query(
        `select extensions.ST_Y(p::extensions.geometry) as latitude,extensions.ST_X(p::extensions.geometry) as longitude from (select extensions.ST_Project(app.address_geog('{"latitude":24,"longitude":72}'::jsonb),$1::double precision,1.5707963267948966::double precision) as p) q`,
        [distance],
      )
    ).rows[0];
    const subject = pickupSearchSubject(
      { latitude: 24, longitude: 72 },
      [],
      [],
    );
    const result = await assessPickupProximity(db, subject, origin);
    expect(result.truckDistanceM).toBeCloseTo(distance, 3);
    expect(result.withinRange).toBe(inside);
  },
);
it('finds a pickup near the future corridor even when far from the truck', async () => {
  const result = await assessPickupProximity(
    db,
    pickupSearchSubject({ latitude: 24, longitude: 72 }, stops, legs),
    { latitude: 31, longitude: 72.1 },
  );
  expect(result.truckDistanceM).toBeGreaterThan(200000);
  expect(result.remainingRouteDistanceM).toBeLessThan(200000);
  expect(result.withinRange).toBe(true);
});
it.each([12, 19])(
  'excludes completed history and the traversed part of the current leg at latitude%i',
  async (latitude) => {
    const result = await assessPickupProximity(
      db,
      pickupSearchSubject({ latitude: 24, longitude: 72 }, stops, legs),
      { latitude, longitude: 72 },
    );
    expect(result.withinRange).toBe(false);
    expect(result.status).toBe('OUTSIDE_RANGE');
  },
);
it('allows a pickup near the truck off the approved corridor and retains missing-route uncertainty', async () => {
  const subject = pickupSearchSubject({ latitude: 24, longitude: 74 }, stops, [
    { ...legs[1]!, road_geometry: null },
    legs[2]!,
  ]);
  const near = await assessPickupProximity(db, subject, {
    latitude: 24,
    longitude: 74.1,
  });
  expect(near.withinRange).toBe(true);
  const unknown = await assessPickupProximity(db, subject, {
    latitude: 20,
    longitude: 72,
  });
  expect(unknown.status).toBe('UNAVAILABLE');
});

it('handles a zero-length saved current leg without inventing an approach line', async () => {
  const result = await assessPickupProximity(
    db,
    {
      position: { latitude: 24, longitude: 72 },
      lines: [
        {
          geometry: {
            type: 'LineString',
            coordinates: [
              [72, 24],
              [72, 24],
            ],
          },
          trim: true,
        },
      ],
      routeGeometryStatus: 'COMPLETE',
    },
    { latitude: 24.1, longitude: 72 },
  );
  expect(result.withinRange).toBe(true);
  expect(result.remainingRouteDistanceM).toBeGreaterThan(10000);
  expect(result.remainingRouteDistanceM).toBeLessThan(20000);
});
