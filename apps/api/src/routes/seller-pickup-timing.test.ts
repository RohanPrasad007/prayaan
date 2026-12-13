import { once } from 'node:events';
import express from 'express';
import { beforeAll, afterAll, beforeEach, expect, it, vi } from 'vitest';
import { sellerPickupTiming } from '../seller-pickup-timing.js';
const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  requireBusiness: vi.fn(),
  handoff: vi.fn(),
  freight: vi.fn(),
}));
vi.mock('../db.js', async (original) => ({
  ...(await original<typeof import('../db.js')>()),
  pool: { query: mocks.query },
  transaction: async (fn: any) => fn({ query: mocks.query }),
}));
vi.mock('../http.js', async (original) => ({
  ...(await original<typeof import('../http.js')>()),
  requireBusiness: mocks.requireBusiness,
}));
vi.mock('../consignment-handoff-access.js', () => ({
  requireConsignmentHandoffActor: mocks.handoff,
}));
vi.mock('../pickup-freight-guard.js', () => ({
  requirePickupFreight: mocks.freight,
  requireDriverPickupFreight: vi.fn(),
}));
import execution from './execution.js';
import { errorHandler, ApiError } from '../http.js';
const id = (n: number) =>
  `550e8400-e29b-41d4-a716-${String(n).padStart(12, '0')}`;
const cargo = id(1),
  trip = id(2),
  driver = id(3);
let server: ReturnType<ReturnType<typeof express>['listen']>, base: string;
let status = 'ASSIGNED',
  ready = true,
  trips: any[] = [],
  latest: any;
const now = Date.now();
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    req.actor = { userId: 'fixture-actor' };
    next();
  });
  app.use(execution, errorHandler);
  server = app.listen(0);
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('No test port');
  base = `http://127.0.0.1:${address.port}`;
});
afterAll(
  async () => new Promise<void>((resolve) => server.close(() => resolve())),
);
beforeEach(() => {
  status = 'ASSIGNED';
  ready = true;
  trips = [{ id: trip, status: 'ACKNOWLEDGED', driver_id: driver }];
  latest = undefined;
  mocks.requireBusiness.mockReset().mockResolvedValue(undefined);
  mocks.handoff.mockReset().mockResolvedValue(undefined);
  mocks.freight.mockReset().mockResolvedValue(undefined);
  mocks.query
    .mockReset()
    .mockImplementation(async (sql: string, args: any[]) => {
      if (sql.includes('from app.consignments where id='))
        return {
          rows: [
            {
              id: cargo,
              seller_business_id: id(4),
              status,
              is_cargo_ready: ready,
            },
          ],
          rowCount: 1,
        };
      if (sql.includes('seller_pickup_quote_state'))
        return { rows: [{ quote_state: 'ACCEPTED', assignment_ready: true }] };
      if (sql.includes('from app.trip_consignments tc')) return { rows: trips };
      if (sql.includes('from app.pickup_handoff_codes'))
        return { rows: latest ? [latest] : [] };
      if (sql.includes('insert into app.pickup_handoff_codes')) {
        latest = {
          id: args[0],
          trip_id: trip,
          created_at: new Date(),
          expires_at: new Date(Date.now() + 300000),
          consumed_at: null,
          revoked_at: null,
          verified_by_driver_id: null,
        };
        return { rows: [{ ...latest, server_now: new Date() }], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
    });
});
async function read() {
  const r = await fetch(`${base}/consignments/${cargo}/pickup-code-readiness`);
  return { status: r.status, body: await r.json() };
}
async function issue() {
  const r = await fetch(`${base}/consignments/${cargo}/pickup-code`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  });
  return { status: r.status, body: await r.json() };
}
it('returns non-secret timing and separate prerequisites, with no code/hash read', async () => {
  const r = await read();
  expect(r.status).toBe(200);
  expect(r.body.data).toMatchObject({
    cargoReady: true,
    assignmentReady: true,
    canIssueCode: true,
    tripId: trip,
    codeState: 'NONE',
    challengeId: null,
    reissueAt: null,
    retryAfterSeconds: 0,
  });
  expect(JSON.stringify(r.body)).not.toMatch(/code_hash|"code":/);
  expect(
    mocks.query.mock.calls.every(([sql]) => !sql.includes('code_hash')),
  ).toBe(true);
});
it('issues one challenge with authoritative timing and reports its cooldown on reload', async () => {
  const r = await issue();
  expect(r.status).toBe(201);
  expect(r.body.data.code).toMatch(/^\d{6}$/);
  expect(
    Date.parse(r.body.data.expiresAt) - Date.parse(r.body.data.issuedAt),
  ).toBe(300000);
  expect(
    Date.parse(r.body.data.reissueAt) - Date.parse(r.body.data.issuedAt),
  ).toBe(60000);
  const fresh = await read();
  expect(fresh.body.data).toMatchObject({
    codeState: 'ACTIVE',
    challengeId: r.body.data.challengeId,
    canIssueCode: false,
    blocker: { code: 'PICKUP_CODE_RATE_LIMIT' },
  });
  expect(fresh.body.data.retryAfterSeconds).toBeGreaterThan(0);
  const again = await issue();
  expect(again.status).toBe(429);
  expect(again.body.error.details).toHaveProperty('reissueAt');
  expect(
    mocks.query.mock.calls.filter(([sql]) =>
      sql.includes('insert into app.pickup_handoff_codes'),
    ),
  ).toHaveLength(1);
});
it('does not use a cancelled historical trip or choose between two current trips', async () => {
  const first = await issue();
  expect(first.body.data.tripId).toBe(trip);
  trips.push({ id: id(5), status: 'ACKNOWLEDGED', driver_id: id(6) });
  expect((await read()).body.data.blocker.code).toBe(
    'TRIP_ASSIGNMENT_AMBIGUOUS',
  );
  expect((await issue()).status).toBe(409);
  expect(
    mocks.query.mock.calls.some(([sql]) =>
      sql.includes("t.status in ('AWAITING_ACK','ACKNOWLEDGED','IN_PROGRESS')"),
    ),
  ).toBe(true);
});
it('does not issue without a live assignment', async () => {
  trips = [{ id: trip, status: 'ACKNOWLEDGED', driver_id: null }];
  expect((await read()).body.data.canIssueCode).toBe(false);
  expect((await issue()).status).toBe(409);
});
it('denies an unrelated business before reading challenge metadata', async () => {
  mocks.requireBusiness.mockRejectedValue(
    new ApiError(403, 'FORBIDDEN', 'Denied'),
  );
  expect((await read()).status).toBe(403);
  expect(
    mocks.query.mock.calls.some(([sql]) =>
      sql.includes('pickup_handoff_codes'),
    ),
  ).toBe(false);
});
it.each(['IN_TRANSIT', 'DELIVERED', 'CANCELLED'])(
  'blocks issuance/read eligibility after %s',
  async (terminal) => {
    status = terminal;
    expect((await read()).body.data.canIssueCode).toBe(false);
    expect((await issue()).status).toBe(409);
  },
);
it('classifies expiry, verification, revocation, replaced Driver and old trip without exposing a secret', () => {
  const c = {
    id: id(9),
    trip_id: trip,
    created_at: new Date(now - 120000),
    expires_at: new Date(now + 180000),
    consumed_at: null,
    revoked_at: null,
    verified_by_driver_id: null,
  };
  expect(sellerPickupTiming(c, trip, driver, now).codeState).toBe('ACTIVE');
  expect(
    sellerPickupTiming(
      { ...c, expires_at: new Date(now - 1) },
      trip,
      driver,
      now,
    ).codeState,
  ).toBe('EXPIRED');
  expect(
    sellerPickupTiming(
      { ...c, consumed_at: new Date(now), verified_by_driver_id: driver },
      trip,
      driver,
      now,
    ).codeState,
  ).toBe('VERIFIED');
  expect(
    sellerPickupTiming(
      { ...c, consumed_at: new Date(now), verified_by_driver_id: id(7) },
      trip,
      driver,
      now,
    ).codeState,
  ).toBe('REVOKED');
  expect(sellerPickupTiming(c, id(8), driver, now).codeState).toBe('REVOKED');
});
