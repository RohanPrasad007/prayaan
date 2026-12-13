import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  clientQuery: vi.fn(),
  roadPlan: vi.fn(),
  transaction: vi.fn(),
  entitlement: vi.fn(),
}));
vi.mock('../db.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../db.js')>()),
  pool: { query: mocks.query },
  transaction: mocks.transaction,
}));
vi.mock('../directed-road-plan.js', () => ({
  calculateDirectedRoadPlan: mocks.roadPlan,
}));
vi.mock('../idempotency.js', () => ({
  idempotent: () => (_request: unknown, _response: unknown, next: () => void) =>
    next(),
}));
vi.mock('../vehicle-fit.js', async (original) => ({
  ...(await original<typeof import('../vehicle-fit.js')>()),
  assertVehicleFitsCargo: () => undefined,
}));
vi.mock('../subscription-entitlement.js', () => ({
  requireActiveSubscription: mocks.entitlement,
}));
vi.mock('../http.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../http.js')>();
  return { ...actual, requireBusiness: async () => undefined };
});

import pooling from './pooling.js';
import { ApiError, errorHandler } from '../http.js';

const tripId = randomUUID();
const cargoId = randomUUID();
const vehicleId = randomUUID();
const rateCardId = randomUUID();
const ownerId = randomUUID();
const stopIds = [randomUUID(), randomUUID()];
const legId = randomUUID();
const origin = {
  city: 'Delhi',
  address: 'Gate A',
  latitude: 28.6,
  longitude: 77.2,
};
const destination = {
  city: 'Noida',
  address: 'Gate B',
  latitude: 28.7,
  longitude: 77.3,
};
const geometry = {
  type: 'LineString',
  coordinates: [
    [77.2, 28.6],
    [77.3, 28.7],
  ],
};
const body = {
  expectedTripVersion: 7,
  vehicleId,
  rateCardId,
  operatorReviewConfirmed: true,
  operatorReviewNote: 'Checked road suitability with the fleet dispatcher.',
  stops: [
    { kind: 'PICKUP', address: origin },
    { kind: 'DROP', address: destination },
  ],
  legs: [{ consignmentIds: [cargoId] }],
};

let server: ReturnType<ReturnType<typeof express>['listen']>;
let base: string;

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    (request as typeof request & { actor: unknown }).actor = {
      userId: ownerId,
      sessionId: 'test-session',
    };
    next();
  });
  app.use('/api/v1', pooling);
  app.use(errorHandler);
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
  mocks.entitlement.mockResolvedValue(undefined);
  const trip = {
    owner_business_id: ownerId,
    status: 'PLANNED',
    version: 7,
    planned_start_at: new Date().toISOString(),
    planned_end_at: new Date(Date.now() + 10 * 60 * 60 * 1000).toISOString(),
  };
  const cargo = {
    id: cargoId,
    origin,
    destination,
    weight_kg: 100,
    volume_m3: 1,
    package_equivalent: 2,
  };
  mocks.query.mockImplementation(async (sql: string) => {
    if (sql.includes('from app.trips'))
      return {
        rows: [{ ...trip, planned_start_at: new Date().toISOString() }],
        rowCount: 1,
      };
    if (sql.includes('from app.vehicles'))
      return {
        rows: [
          {
            owner_business_id: ownerId,
            status: 'AVAILABLE',
            archived_at: null,
          },
        ],
        rowCount: 1,
      };
    if (sql.includes('from app.trip_consignments'))
      return { rows: [cargo], rowCount: 1 };
    throw new Error(`Unexpected read: ${sql}`);
  });
  let stop = 0;
  mocks.clientQuery.mockImplementation(async (sql: string) => {
    if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
    if (sql.includes('update app.vehicle_capacity_holds'))
      return { rows: [], rowCount: 0 };
    if (sql.includes('as reserved,') && sql.includes('as held'))
      return {
        rows: [{ reserved: false, planned: false, held: false }],
        rowCount: 1,
      };
    if (sql.includes('from app.trips'))
      return {
        rows: [{ ...trip, planned_start_at: new Date().toISOString() }],
        rowCount: 1,
      };
    if (sql.includes('from app.route_stops')) return { rows: [], rowCount: 0 };
    if (sql.includes('from app.vehicles'))
      return {
        rows: [
          {
            owner_business_id: ownerId,
            status: 'AVAILABLE',
            archived_at: null,
            payload_kg: 1000,
            volume_m3: 10,
            package_capacity: 20,
          },
        ],
        rowCount: 1,
      };
    if (sql.includes('from app.freight_estimates'))
      return { rows: [], rowCount: 0 };
    if (sql.includes('update app.consignments set estimated_delivery_at'))
      return { rows: [], rowCount: 1 };
    if (sql.includes('from app.rate_cards'))
      return {
        rows: [
          {
            owner_business_id: ownerId,
            rate_minor_per_km: '2000',
            body_multiplier_bp: 10000,
          },
        ],
        rowCount: 1,
      };
    if (sql.includes('from app.trip_consignments'))
      return { rows: [cargo], rowCount: 1 };
    if (sql.includes('insert into app.route_stops'))
      return { rows: [{ id: stopIds[stop++] }], rowCount: 1 };
    if (sql.includes('insert into app.route_legs'))
      return { rows: [{ id: legId }], rowCount: 1 };
    if (
      sql.includes('insert into app.trip_leg_consignments') ||
      sql.includes('update app.trips')
    )
      return { rows: [], rowCount: 1 };
    throw new Error(`Unexpected write: ${sql}`);
  });
  mocks.transaction.mockImplementation(
    async (
      callback: (client: {
        query: typeof mocks.clientQuery;
      }) => Promise<unknown>,
    ) => callback({ query: mocks.clientQuery }),
  );
  mocks.roadPlan.mockResolvedValue({
    legs: [
      {
        sequence: 0,
        distanceM: 1000,
        durationSeconds: 120,
        provider: 'GEOAPIFY',
        profile: 'drive',
        observedAt: '2026-12-08T00:00:00.000Z',
        geometry,
        truckSafe: false,
      },
    ],
  });
});

it('persists directed geometry, provenance, review and cost under the trip transaction', async () => {
  const response = await fetch(`${base}/api/v1/trips/${tripId}/route/road`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': randomUUID(),
    },
    body: JSON.stringify(body),
  });
  expect(response.status).toBe(201);
  expect((await response.json()).data).toMatchObject({
    routeVersion: 8,
    source: 'ROAD_PROVIDER',
    truckSafe: false,
    tollsIncluded: false,
  });
  const legInsert = mocks.clientQuery.mock.calls.find(([sql]) =>
    String(sql).includes('insert into app.route_legs'),
  );
  expect(legInsert?.[1]).toMatchObject([
    tripId,
    0,
    stopIds[0],
    stopIds[1],
    1000,
    expect.any(String),
    rateCardId,
    120,
    'GEOAPIFY',
    'drive',
    '2026-12-08T00:00:00.000Z',
    JSON.stringify(geometry),
    8,
    ownerId,
    body.operatorReviewNote,
    false,
    null,
    null,
  ]);
  expect(
    mocks.clientQuery.mock.calls.some(([sql]) =>
      String(sql).includes('insert into app.trip_leg_consignments'),
    ),
  ).toBe(true);
});

it('requires a recorded physical packing review before road-route commit', async () => {
  const physicalCargo = {
    id: cargoId,
    origin,
    destination,
    weight_kg: 100,
    volume_m3: 1,
    package_equivalent: null,
    package_count: 20,
    packing_version: 1,
  };
  const read = mocks.query.getMockImplementation()!;
  mocks.query.mockImplementation(async (sql: string) =>
    sql.includes('from app.trip_consignments')
      ? { rows: [physicalCargo], rowCount: 1 }
      : read(sql),
  );
  const write = mocks.clientQuery.getMockImplementation()!;
  mocks.clientQuery.mockImplementation(async (sql: string) =>
    sql.includes('from app.trip_consignments')
      ? { rows: [physicalCargo], rowCount: 1 }
      : write(sql),
  );
  const send = (payload: unknown) =>
    fetch(`${base}/api/v1/trips/${tripId}/route/road`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': randomUUID(),
      },
      body: JSON.stringify(payload),
    });
  const missing = await send(body);
  expect(missing.status).toBe(409);
  expect((await missing.json()).error.code).toBe('CARGO_FIT_REVIEW_REQUIRED');
  expect(mocks.roadPlan).not.toHaveBeenCalled();
  const reviewed = await send({
    ...body,
    cargoFitReview: {
      confirmed: true,
      note: 'Checked outer packages against truck door, floor area and handling limits.',
    },
  });
  expect(reviewed.status).toBe(201);
  expect((await reviewed.json()).data.cargoFitReviewRequired).toBe(true);
  const inserted = mocks.clientQuery.mock.calls.find(([sql]) =>
    String(sql).includes('insert into app.route_legs'),
  );
  expect(inserted?.[1]).toMatchObject([
    tripId,
    0,
    stopIds[0],
    stopIds[1],
    1000,
    expect.any(String),
    rateCardId,
    120,
    'GEOAPIFY',
    'drive',
    '2026-12-08T00:00:00.000Z',
    JSON.stringify(geometry),
    8,
    ownerId,
    body.operatorReviewNote,
    true,
    ownerId,
    'Checked outer packages against truck door, floor area and handling limits.',
  ]);
  mocks.clientQuery.mockClear();
  const withoutNotes = await send({
    ...body,
    operatorReviewNote: undefined,
    cargoFitReview: { confirmed: true },
  });
  expect(withoutNotes.status).toBe(201);
  const optionalInsert = mocks.clientQuery.mock.calls.find(([sql]) =>
    String(sql).includes('insert into app.route_legs'),
  );
  expect(optionalInsert?.[1][14]).toBeNull();
  expect(optionalInsert?.[1][16]).toBe(ownerId);
  expect(optionalInsert?.[1][17]).toBeNull();
});
it.each([undefined, false])(
  'requires affirmative road confirmation even without notes (%s)',
  async (confirmed) => {
    const response = await fetch(`${base}/api/v1/trips/${tripId}/route/road`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': randomUUID(),
      },
      body: JSON.stringify({
        ...body,
        operatorReviewConfirmed: confirmed,
        operatorReviewNote: undefined,
        cargoFitReview: { confirmed: true },
      }),
    });
    expect(response.status).toBe(400);
    expect(mocks.roadPlan).not.toHaveBeenCalled();
  },
);
it.each([undefined, 'ok', '   '])(
  'accepts optional/short road notes (%s) with recorded consent',
  async (note) => {
    const response = await fetch(`${base}/api/v1/trips/${tripId}/route/road`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': randomUUID(),
      },
      body: JSON.stringify({ ...body, operatorReviewNote: note }),
    });
    expect(response.status).toBe(201);
    const inserted = mocks.clientQuery.mock.calls.find(([sql]) =>
      String(sql).includes('insert into app.route_legs'),
    );
    expect(inserted?.[1][13]).toBe(ownerId);
    expect(inserted?.[1][14]).toBe(note?.trim() || null);
  },
);

it('blocks a road plan that cannot fit buffered travel and service into the trip window', async () => {
  for (const query of [mocks.query, mocks.clientQuery]) {
    const original = query.getMockImplementation()!;
    query.mockImplementation(async (sql: string, ...args: unknown[]) => {
      const result = await original(sql, ...args);
      return sql.includes('from app.trips')
        ? {
            ...result,
            rows: result.rows.map((row: object) => ({
              ...row,
              planned_end_at: new Date(Date.now() + 60000).toISOString(),
            })),
          }
        : result;
    });
  }
  const response = await fetch(`${base}/api/v1/trips/${tripId}/route/road`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  expect(response.status).toBe(409);
  expect((await response.json()).error.code).toBe('DELIVERY_WINDOW_CONFLICT');
});

it('rejects a stale trip before contacting the road provider or writing anything', async () => {
  mocks.query.mockResolvedValueOnce({
    rows: [{ owner_business_id: ownerId, status: 'PLANNED', version: 8 }],
    rowCount: 1,
  });
  const response = await fetch(`${base}/api/v1/trips/${tripId}/route/road`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': randomUUID(),
    },
    body: JSON.stringify(body),
  });
  expect(response.status).toBe(409);
  expect((await response.json()).error.code).toBe('STALE_TRIP');
  expect(mocks.roadPlan).not.toHaveBeenCalled();
  expect(mocks.transaction).not.toHaveBeenCalled();
});

it('rejects an archived vehicle before spending provider credits', async () => {
  const read = mocks.query.getMockImplementation()!;
  mocks.query.mockImplementation(async (sql: string) =>
    sql.includes('from app.vehicles')
      ? {
          rows: [
            {
              owner_business_id: ownerId,
              status: 'AVAILABLE',
              archived_at: new Date(),
            },
          ],
          rowCount: 1,
        }
      : read(sql),
  );
  const response = await fetch(`${base}/api/v1/trips/${tripId}/route/road`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': randomUUID(),
    },
    body: JSON.stringify(body),
  });
  expect(response.status).toBe(409);
  expect((await response.json()).error.code).toBe('VEHICLE_UNAVAILABLE');
  expect(mocks.roadPlan).not.toHaveBeenCalled();
});

it('does not save a road route when another trip holds the vehicle window', async () => {
  const write = mocks.clientQuery.getMockImplementation()!;
  mocks.clientQuery.mockImplementation(async (sql: string) =>
    sql.includes('as reserved,') && sql.includes('as held')
      ? {
          rows: [{ reserved: false, planned: true, held: false }],
          rowCount: 1,
        }
      : write(sql),
  );
  const response = await fetch(`${base}/api/v1/trips/${tripId}/route/road`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': randomUUID(),
    },
    body: JSON.stringify(body),
  });
  expect(response.status).toBe(409);
  expect((await response.json()).error.code).toBe('VEHICLE_WINDOW_CONFLICT');
  expect(
    mocks.clientQuery.mock.calls.some(([sql]) =>
      String(sql).includes('insert into app.route_stops'),
    ),
  ).toBe(false);
});

it('rechecks suspension after road calculation under the trip lock', async () => {
  const write = mocks.clientQuery.getMockImplementation()!;
  mocks.clientQuery.mockImplementation(async (sql: string) =>
    sql.includes('from app.vehicles')
      ? {
          rows: [
            {
              owner_business_id: ownerId,
              status: 'SUSPENDED',
              archived_at: null,
            },
          ],
          rowCount: 1,
        }
      : write(sql),
  );
  const response = await fetch(`${base}/api/v1/trips/${tripId}/route/road`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': randomUUID(),
    },
    body: JSON.stringify(body),
  });
  expect(response.status).toBe(409);
  expect((await response.json()).error.code).toBe('VEHICLE_UNAVAILABLE');
  expect(mocks.roadPlan).toHaveBeenCalledOnce();
  expect(
    mocks.clientQuery.mock.calls.some(([sql]) =>
      String(sql).includes('insert into app.route_stops'),
    ),
  ).toBe(false);
});

it.each(['road-preview', 'road'])(
  'rejects an unsubscribed fleet before using provider credits on %s',
  async (path) => {
    mocks.entitlement.mockRejectedValueOnce(
      new ApiError(
        409,
        'SUBSCRIPTION_REQUIRED',
        'Active subscription required',
      ),
    );
    const response = await fetch(
      `${base}/api/v1/trips/${tripId}/route/${path}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(path === 'road' ? { 'Idempotency-Key': randomUUID() } : {}),
        },
        body: JSON.stringify(
          path === 'road'
            ? body
            : {
                expectedTripVersion: body.expectedTripVersion,
                stops: body.stops,
                legs: body.legs,
              },
        ),
      },
    );
    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe('SUBSCRIPTION_REQUIRED');
    expect(mocks.roadPlan).not.toHaveBeenCalled();
  },
);

it('previews every approved split gate and rejects omitted allocations before provider use', async () => {
  const middle = {
    ...destination,
    address: 'Intermediate gate',
    latitude: 28.65,
    longitude: 77.25,
  };
  const drops = [
    { id: randomUUID(), sequence: 0, address: middle },
    { id: randomUUID(), sequence: 1, address: destination },
  ];
  const read = mocks.query.getMockImplementation()!;
  mocks.query.mockImplementation((sql: string) => {
    if (sql.includes('from app.trip_consignments')) {
      expect(sql).toContain(
        'app.consignment_split_plan_view(c.id) as split_plan',
      );
      return {
        rows: [
          {
            id: cargoId,
            origin,
            destination,
            split_plan: { consignmentId: cargoId, drops },
          },
        ],
        rowCount: 1,
      };
    }
    return read(sql);
  });
  const input = {
    expectedTripVersion: 7,
    stops: [
      body.stops[0],
      ...drops.map((d) => ({
        kind: 'DROP',
        address: d.address,
        splitDropId: d.id,
      })),
    ],
    legs: [{ consignmentIds: [cargoId] }, { consignmentIds: [cargoId] }],
  };
  const send = (value: unknown) =>
    fetch(`${base}/api/v1/trips/${tripId}/route/road-preview`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(value),
    });
  const valid = await send(input);
  expect(valid.status, JSON.stringify(await valid.json())).toBe(200);
  expect(mocks.roadPlan).toHaveBeenCalledWith(input.stops);
  mocks.roadPlan.mockClear();
  const missing = await send({
    expectedTripVersion: 7,
    stops: body.stops,
    legs: body.legs,
  });
  expect(missing.status).toBe(409);
  expect((await missing.json()).error.code).toBe('SPLIT_ROUTE_MISMATCH');
  expect(mocks.roadPlan).not.toHaveBeenCalled();
});
