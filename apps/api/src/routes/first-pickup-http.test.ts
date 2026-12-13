import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { beforeAll, beforeEach, afterAll, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({
  query: vi.fn(),
  capacity: vi.fn(),
  driver: vi.fn(),
  freight: vi.fn(),
}));
vi.mock('../db.js', async (o) => ({
  ...(await o<typeof import('../db.js')>()),
  transaction: (f: any) => f({ query: m.query }),
}));
vi.mock('./fleet.js', () => ({ requireDriver: m.driver }));
vi.mock('../pickup-freight-guard.js', () => ({
  requireDriverPickupFreight: m.freight,
  requirePickupFreight: vi.fn(),
}));
vi.mock('../pool-stop-execution.js', () => ({
  assertNextPoolCargo: vi.fn(),
  rejectWholePooledDelivery: vi.fn(),
}));
vi.mock('../first-pickup-measurement.js', async (o) => ({
  ...(await o<typeof import('../first-pickup-measurement.js')>()),
  requireFirstPickupCapacity: m.capacity,
}));
import execution from './execution.js';
import { errorHandler } from '../http.js';
import { ApiError } from '../errors.js';
const trip = randomUUID(),
  cargo = randomUUID(),
  item = randomUUID(),
  evidence = randomUUID(),
  event = randomUUID();
let server: ReturnType<ReturnType<typeof express>['listen']>, base: string;
let source: string, evidencePresent: boolean;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    Object.assign(req, { actor: { userId: 'driver-user' } });
    next();
  });
  app.use('/api/v1', execution);
  app.use(errorHandler);
  server = app.listen(0);
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/driver/trips/${trip}/load-events`;
});
afterAll(async () => {
  server.close();
  await once(server, 'close');
});
beforeEach(() => {
  vi.clearAllMocks();
  source = 'SELLER_PROFILE_CONFIRMED';
  evidencePresent = true;
  m.driver.mockResolvedValue({ id: 'driver' });
  m.capacity.mockResolvedValue(undefined);
  m.freight.mockResolvedValue(undefined);
  m.query.mockImplementation(async (sql: string, args: any[]) => {
    if (sql.includes('app.actor_can_correct_measurement'))
      return { rows: [{ allowed: true }], rowCount: 1 };
    if (sql.includes('from app.consignment_split_plans'))
      return { rows: [], rowCount: 0 };
    if (sql.startsWith('select status from app.trips'))
      return { rows: [{ status: 'ACKNOWLEDGED' }], rowCount: 1 };
    if (sql.startsWith('select status from app.consignments'))
      return { rows: [{ status: 'ASSIGNED' }], rowCount: 1 };
    if (sql.includes('select t.status from app.driver_assignments'))
      return { rows: [{ status: 'ACKNOWLEDGED' }], rowCount: 1 };
    if (sql.includes('select c.* from app.consignments'))
      return {
        rows: [
          {
            id: cargo,
            order_id: 'order',
            seller_business_id: 'seller',
            weight_kg: 1020,
            package_count: 20,
            cargo_measurement_source: source,
            is_cargo_ready: true,
            status: 'ASSIGNED',
          },
        ],
        rowCount: 1,
      };
    if (sql.includes('from app.pickup_handoff_codes'))
      return { rows: [{}], rowCount: 1 };
    if (sql.includes('from app.evidence_records'))
      return {
        rows: evidencePresent ? [{}] : [],
        rowCount: evidencePresent ? 1 : 0,
      };
    if (sql.includes('from app.order_items'))
      return { rows: [{ id: item, quantity: '1000' }], rowCount: 1 };
    if (sql.includes('from app.consignment_weight_policies'))
      return { rows: [], rowCount: 0 };
    if (sql.includes('from app.load_events') && sql.includes("kind='LOAD'"))
      return {
        rows: [
          {
            id: 'loaded',
            actual_weight_kg: 1000,
            actual_package_count: 20,
            status: 'RECORDED',
          },
        ],
        rowCount: 1,
      };
    if (sql.includes('select order_item_id,actual_quantity'))
      return {
        rows: [{ order_item_id: item, actual_quantity: 1000 }],
        rowCount: 1,
      };
    if (sql.includes('insert into app.load_events'))
      return {
        rows: [
          {
            id: event,
            kind: args[3],
            status: args[8],
            actual_weight_kg: args[5],
            actual_package_count: args[7],
          },
        ],
        rowCount: 1,
      };
    if (sql.startsWith('insert into')) return { rows: [], rowCount: 1 };
    throw new Error(`Unexpected SQL ${sql}`);
  });
});
const send = (change: Record<string, unknown> = {}) =>
  fetch(base, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      consignmentId: cargo,
      kind: 'LOAD',
      actualWeightKg: 1020,
      actualPackageCount: 20,
      evidenceId: evidence,
      items: [{ orderItemId: item, actualQuantity: 1000 }],
      ...change,
    }),
  });
it.each([1020, 1000])(
  'records first scale measurement %s with matched counts and validated route, without faking EXACT',
  async (actualWeightKg) => {
    const r = await send({ actualWeightKg });
    expect(r.status).toBe(201);
    const d = (await r.json()).data;
    expect(d.status).toBe('RECORDED');
    expect(d.weightAssessment).toMatchObject({
      classification: 'NO_BASELINE',
      baselineKind: 'PROFILE_ALLOWANCE',
      firstMeasurementAccepted: true,
    });
    expect(m.capacity).toHaveBeenCalledWith(
      expect.anything(),
      trip,
      cargo,
      actualWeightKg,
    );
    expect(m.freight).toHaveBeenCalled();
  },
);
it.each([
  { items: [{ orderItemId: item, actualQuantity: 100 }] },
  { actualPackageCount: 19 },
  { actualWeightKg: 1021 },
  { actualWeightKg: 0 },
  { items: undefined },
])(
  'retains review for discrepancies or incomplete explicit observations: %j',
  async (change) => {
    const r = await send(change);
    expect(r.status).toBe(201);
    expect((await r.json()).data.status).toBe('REVIEW_REQUIRED');
    expect(m.capacity).not.toHaveBeenCalled();
  },
);
it('does not record an accepted pickup when current capacity fails', async () => {
  m.capacity.mockRejectedValue(
    new ApiError(409, 'CAPACITY_EXCEEDED', 'Replan cargo'),
  );
  expect((await send()).status).toBe(409);
  expect(
    m.query.mock.calls.some(([s]) => s.includes('insert into app.load_events')),
  ).toBe(false);
});
it('retains evidence and driver access guards', async () => {
  evidencePresent = false;
  expect((await send()).status).toBe(400);
  expect(m.capacity).not.toHaveBeenCalled();
  m.driver.mockRejectedValue(
    new ApiError(403, 'FORBIDDEN', 'Driver unavailable'),
  );
  expect((await send()).status).toBe(403);
});
it('compares delivery to actual loaded weight, not the profile allowance', async () => {
  const r = await send({ kind: 'UNLOAD', actualWeightKg: 1000 });
  expect(r.status).toBe(201);
  const d = (await r.json()).data;
  expect(d.status).toBe('RECORDED');
  expect(d.weightAssessment).toMatchObject({
    classification: 'EXACT',
    baselineKind: 'LOADED',
    firstMeasurementAccepted: false,
  });
  expect(m.capacity).not.toHaveBeenCalled();
});
it('keeps genuine delivery variance subject to its policy', async () => {
  const r = await send({ kind: 'UNLOAD', actualWeightKg: 990 });
  expect(r.status).toBe(201);
  expect((await r.json()).data).toMatchObject({
    status: 'REVIEW_REQUIRED',
    weightAssessment: {
      classification: 'UNCONFIGURED',
      baselineKind: 'LOADED',
    },
  });
});

it('rechecks only the authenticated Driver’s saved event through the guarded transaction', async () => {
  m.query.mockResolvedValue({
    rows: [{ result: { eventId: event, status: 'RECORDED', rechecked: true } }],
  });
  const r = await fetch(`${base}/${event}/recheck`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  });
  expect(r.status).toBe(200);
  expect((await r.json()).data).toMatchObject({
    eventId: event,
    rechecked: true,
  });
  expect(m.driver).toHaveBeenCalled();
  expect(m.query).toHaveBeenCalledWith(
    'select app.recheck_profile_pickup($1,$2) as result',
    [trip, event],
  );
});
it('refuses measurement payload changes and preserves a failed recheck reason', async () => {
  const url = `${base}/${event}/recheck`;
  const sendBody = (body: object) =>
    fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  expect((await sendBody({ actualWeightKg: 1000 })).status).toBe(400);
  expect(m.query).not.toHaveBeenCalled();
  m.query.mockResolvedValue({
    rows: [
      {
        result: {
          code: 'PICKUP_REVIEW_STILL_REQUIRED',
          message: 'Saved item quantities do not match',
        },
      },
    ],
  });
  const r = await sendBody({});
  expect(r.status).toBe(409);
  expect((await r.json()).error.code).toBe('PICKUP_REVIEW_STILL_REQUIRED');
});
