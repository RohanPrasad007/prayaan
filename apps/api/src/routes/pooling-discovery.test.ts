import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { beforeAll, afterAll, beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ query: vi.fn(), requireBusiness: vi.fn() }));
vi.mock('../db.js', async (original) => ({
  ...(await original<typeof import('../db.js')>()),
  pool: { query: mocks.query },
}));
vi.mock('../http.js', async (original) => ({
  ...(await original<typeof import('../http.js')>()),
  requireBusiness: mocks.requireBusiness,
}));
import pooling from './active-pooling.js';
import { ApiError, errorHandler } from '../http.js';
const business = randomUUID(),
  requestId = randomUUID();
let base: string, server: ReturnType<ReturnType<typeof express>['listen']>;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as typeof req & { actor: unknown }).actor = { userId: 'owner' };
    next();
  });
  app.use(pooling, errorHandler);
  server = app.listen(0);
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  server.close();
  await once(server, 'close');
});
beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireBusiness.mockResolvedValue(undefined);
});
it.each([
  [null, null, false],
  [new Date(Date.now() - 60_000).toISOString(), '10', true],
  [new Date(Date.now() - 900_000).toISOString(), '10', false],
  [new Date().toISOString(), '500', false],
])(
  'reports GPS readiness from the matching trip/driver fix (%s/%s)',
  async (captured, accuracy, ready) => {
    mocks.query
      .mockResolvedValueOnce({
        rows: [
          { id: 'trip-a', gps_captured_at: captured, gps_accuracy_m: accuracy },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ id: requestId }] });
    const response = await fetch(
      `${base}/fleet/pooling?businessId=${business}`,
    );
    expect(response.status).toBe(200);
    expect((await response.json()).data.trips[0]).toMatchObject({
      id: 'trip-a',
      gpsReady: ready,
      gpsCapturedAt: captured,
    });
    expect(mocks.requireBusiness).toHaveBeenCalledWith(
      expect.anything(),
      business,
      'FLEET_OPERATOR',
    );
  },
);
it('discovers both OPEN opportunities and this fleet’s ACCEPTED loads while retaining cargo and freight gates', async () => {
  mocks.query.mockResolvedValue({ rows: [] });
  await fetch(`${base}/fleet/pooling?businessId=${business}`);
  const [sql, params] = mocks.query.mock.calls[1]!;
  expect(sql).toContain("r.status='ACCEPTED' and r.owner_business_id=$4");
  expect(sql).toContain(
    "r.status='OPEN' and (r.owner_business_id is null or r.owner_business_id=$4)",
  );
  expect(sql).toContain('c.is_cargo_ready');
  expect(sql).toContain('f.accepted_at is not null');
  expect(params.slice(3, 7)).toEqual([business, null, 51, 0]);
  expect(params[2]).toBe(200000);
});
it('allows per-fleet hiding of the same accepted opportunities discovery exposes', async () => {
  mocks.query.mockResolvedValue({ rows: [{}], rowCount: 1 });
  const response = await fetch(
    `${base}/fleet/pooling/${requestId}/visibility`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fleetBusinessId: business, hidden: true }),
    },
  );
  expect(response.status).toBe(200);
  expect(mocks.query.mock.calls[0]![0]).toContain(
    "status='ACCEPTED' and owner_business_id=$2",
  );
});
it('checks fleet access before discovery', async () => {
  mocks.requireBusiness.mockRejectedValue(
    new ApiError(403, 'FORBIDDEN', 'Fleet membership required'),
  );
  const response = await fetch(`${base}/fleet/pooling?businessId=${business}`);
  expect(response.status).toBe(403);
  expect(mocks.query).not.toHaveBeenCalled();
});

it('returns an exact older request independently from the discovery page', async () => {
  const row = {
    id: requestId,
    request_status: 'ACCEPTED',
    cargo_status: 'PENDING',
    packing_version: 1,
    package_count: 20,
    weight_kg: '1020',
    volume_m3: '2',
    is_cargo_ready: false,
    hidden: false,
    price: { pricing_snapshot: {} },
  };
  mocks.query
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [row] });
  const response = await fetch(
    `${base}/fleet/pooling?businessId=${business}&requestId=${requestId}`,
  );
  const data = (await response.json()).data;
  expect(data.exactRequest).toEqual({ requestId, found: true });
  expect(data.requests[0]).toMatchObject({
    planningEligible: true,
    pickupReady: false,
    pickupState: 'AWAITING_SELLER_READINESS',
    blocker: null,
  });
  expect(data.requests[0].price).toBeUndefined();
  expect(mocks.query.mock.calls[1]![1].slice(3, 7)).toEqual([
    business,
    requestId,
    51,
    0,
  ]);
});
it('reports page continuation honestly instead of treating truncation as ineligibility', async () => {
  mocks.query
    .mockResolvedValueOnce({
      rows: Array.from({ length: 3 }, (_, i) => ({ id: `trip-${i}` })),
    })
    .mockResolvedValueOnce({
      rows: Array.from({ length: 3 }, (_, i) => ({ id: `request-${i}` })),
    });
  const response = await fetch(
    `${base}/fleet/pooling?businessId=${business}&limit=2&tripOffset=4&requestOffset=6`,
  );
  const data = (await response.json()).data;
  expect(data.trips).toHaveLength(2);
  expect(data.requests).toHaveLength(2);
  expect(data.pagination).toEqual({
    limit: 2,
    tripHasMore: true,
    requestHasMore: true,
    nextTripOffset: 6,
    nextRequestOffset: 8,
  });
});

const tripId = randomUUID();
const origin = { latitude: 24, longitude: 72, city: 'Pickup' },
  destination = { latitude: 26, longitude: 72, city: 'Delivery' };
function selectedFixtures(within = true) {
  return [
    {
      rows: [
        {
          id: tripId,
          gps_position_id: 'position',
          gps_captured_at: new Date().toISOString(),
          gps_accuracy_m: '10',
          gps_latitude: '24',
          gps_longitude: '72',
        },
      ],
    },
    {
      rows: [
        {
          cargo: [
            {
              id: 'cargo',
              status: 'IN_TRANSIT',
              packing_version: 1,
              origin,
              destination,
              weight_kg: '100',
              volume_m3: '1',
              package_equivalent: null,
              package_count: 10,
            },
          ],
          stops: [
            { id: 'p', sequence: 0, kind: 'PICKUP', address: origin },
            { id: 'd', sequence: 1, kind: 'DROP', address: destination },
          ],
          legs: [
            {
              id: 'leg',
              sequence: 0,
              from_stop_id: 'p',
              to_stop_id: 'd',
              source: 'ROAD_PROVIDER',
              road_provider: 'GEOAPIFY',
              road_profile: 'drive',
              road_observed_at: new Date().toISOString(),
              road_geometry: {
                type: 'LineString',
                coordinates: [
                  [72, 24],
                  [72, 26],
                ],
              },
            },
          ],
          members: [{ leg_id: 'leg', consignment_id: 'cargo' }],
          completions: [
            { kind: 'POOL_STOP_COMPLETED', details: { stopId: 'p' } },
          ],
          events: [],
        },
      ],
    },
    {
      rows: [
        {
          id: requestId,
          request_status: 'OPEN',
          cargo_status: 'READY',
          origin,
          destination,
          packing_version: 1,
          weight_kg: '100',
          volume_m3: '1',
          package_count: 10,
          price: { pricing_snapshot: {} },
          pickup_truck_distance_m: within ? 100 : 300000,
          pickup_route_distance_m: within ? 100 : 300000,
          pickup_within_range: within,
        },
      ],
    },
  ];
}
it('filters and ranks before pagination and returns explicit selected-truck proximity without GPS coordinates', async () => {
  for (const result of selectedFixtures())
    mocks.query.mockResolvedValueOnce(result);
  const res = await fetch(
    `${base}/fleet/pooling?businessId=${business}&searchTripId=${tripId}&limit=1`,
  );
  const json = await res.json();
  expect(res.status, JSON.stringify(json)).toBe(200);
  expect(json.data.pickupSearch).toMatchObject({
    radiusM: 200000,
    status: 'READY',
    gpsMaximumAccuracyM: 200,
    gpsMaximumAgeSeconds: 600,
  });
  expect(json.data.requests[0].pickupProximity).toMatchObject({
    withinRange: true,
    truckDistanceM: 100,
    remainingRouteDistanceM: 100,
  });
  expect(json.data.trips[0]).toMatchObject({ gpsAccuracyM: 10 });
  expect(json.data.trips[0].gps_latitude).toBeUndefined();
  expect(json.data.trips[0].gps_position_id).toBeUndefined();
  const [sql, params] = mocks.query.mock.calls[2]!;
  expect(
    sql.indexOf('extensions.ST_DWithin(c.origin_geog,s.area'),
  ).toBeLessThan(sql.indexOf('order by case'));
  expect(params.slice(3)).toEqual([business, null, 2, 0, true]);
});
it('assesses an exact older out-of-range request instead of letting pagination hide its reason', async () => {
  for (const result of selectedFixtures(false))
    mocks.query.mockResolvedValueOnce(result);
  const res = await fetch(
    `${base}/fleet/pooling?businessId=${business}&searchTripId=${tripId}&requestId=${requestId}&requestOffset=9999`,
  );
  const json = await res.json();
  expect(res.status, JSON.stringify(json)).toBe(200);
  expect(json.data.exactRequest).toEqual({ found: true, requestId });
  expect(json.data.requests[0]).toMatchObject({
    planningEligible: false,
    blocker: { code: 'PICKUP_OUTSIDE_SEARCH_RANGE' },
  });
  expect(mocks.query.mock.calls[2]![1][6]).toBe(0);
});
it('does not borrow another Fleet business trip for proximity matching', async () => {
  mocks.query.mockResolvedValue({ rows: [] });
  expect(
    (
      await fetch(
        `${base}/fleet/pooling?businessId=${business}&searchTripId=${tripId}`,
      )
    ).status,
  ).toBe(404);
  expect(mocks.query.mock.calls).toHaveLength(2);
  expect(mocks.query.mock.calls[1]![1]).toEqual([business, tripId, 2, 0]);
});
