import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { beforeAll, afterAll, beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  requireDriver: vi.fn(),
  poolExecution: vi.fn(),
}));
vi.mock('../db.js', async (original) => ({
  ...(await original<typeof import('../db.js')>()),
  transaction: async (work: (client: unknown) => Promise<unknown>) =>
    work({ query: mocks.query }),
}));
vi.mock('./fleet.js', () => ({ requireDriver: mocks.requireDriver }));
vi.mock('../pool-stop-execution.js', async (original) => ({
  ...(await original<typeof import('../pool-stop-execution.js')>()),
  readPoolExecution: mocks.poolExecution,
}));
import execution from './execution.js';
import { errorHandler } from '../http.js';
const trip = randomUUID(),
  assignment = randomUUID();
let acknowledged: number;
let base: string, server: ReturnType<ReturnType<typeof express>['listen']>;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as typeof req & { actor: unknown }).actor = { userId: 'driver-user' };
    next();
  });
  app.use(execution, errorHandler);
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
  acknowledged = Date.now();
  mocks.poolExecution.mockResolvedValue(null);
  mocks.requireDriver.mockResolvedValue({ id: 'driver' });
  mocks.query.mockImplementation(async (sql: string) => {
    if (sql.includes('from app.trips'))
      return { rows: [{ status: 'ACKNOWLEDGED' }] };
    if (sql.includes('from app.driver_assignments'))
      return {
        rows: [{ id: assignment, acknowledged_at: new Date(acknowledged) }],
      };
    if (sql.includes('select id,created_at,details')) return { rows: [] };
    if (sql.includes('insert into app.trip_events'))
      return {
        rows: [{ id: 'arrival-event', created_at: new Date() }],
      };
    throw new Error(`Unexpected query: ${sql}`);
  });
});
const arrive = (capturedAt: string) =>
  fetch(`${base}/driver/trips/${trip}/arrival`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientEventId: randomUUID(), capturedAt }),
  });
it.each([0, 71_000, 120_000])(
  'accepts an observation with %ims clock skew, without altering capture or custody',
  async (skew) => {
    const capturedAt = new Date(acknowledged - skew).toISOString();
    const response = await arrive(capturedAt);
    expect(response.status).toBe(201);
    const writes = mocks.query.mock.calls.filter(
      ([sql]) =>
        /insert|update|delete/i.test(sql) && !sql.includes('for update'),
    );
    expect(writes).toHaveLength(1);
    expect(writes[0]![0]).toContain("'DRIVER_ARRIVED'");
    expect(JSON.parse(writes[0]![1][2]).capturedAt).toBe(capturedAt);
  },
);
it('rejects arrival beyond bounded pre-assignment skew', async () => {
  const response = await arrive(new Date(acknowledged - 120_001).toISOString());
  expect(response.status).toBe(400);
  expect((await response.json()).error.code).toBe('ARRIVAL_BEFORE_ASSIGNMENT');
  expect(
    mocks.query.mock.calls.some(([sql]) => sql.includes('insert into')),
  ).toBe(false);
});
it('still requires the current driver acknowledged assignment', async () => {
  mocks.query.mockImplementation(async (sql: string) => ({
    rows: sql.includes('from app.trips') ? [{ status: 'ACKNOWLEDGED' }] : [],
  }));
  const response = await arrive(new Date().toISOString());
  expect(response.status).toBe(403);
  expect((await response.json()).error.code).toBe('TRIP_ACCESS_DENIED');
});
it.each([-86_400_500, 121_000])(
  'rejects captures outside the server time window (%ims)',
  async (offset) => {
    const response = await arrive(new Date(Date.now() + offset).toISOString());
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('ARRIVAL_TIME_WINDOW');
  },
);

it('returns an already accepted event unchanged even after its capture window expires', async () => {
  const normalQuery = mocks.query.getMockImplementation()!;
  mocks.query.mockImplementation(async (sql: string, ...args: unknown[]) => {
    if (sql.includes('select id,created_at,details'))
      return {
        rows: [
          {
            id: 'existing',
            created_at: '2026-12-07T08:00:00Z',
            same_payload: true,
          },
        ],
      };
    return normalQuery(sql, ...args);
  });
  const response = await arrive('2026-12-07T08:00:00Z');
  expect(response.status).toBe(200);
  expect((await response.json()).data).toMatchObject({
    id: 'existing',
    replayed: true,
  });
  expect(
    mocks.query.mock.calls.some(([sql]) => sql.includes('insert into')),
  ).toBe(false);
});
it('rejects a reused event with a changed payload before considering time tolerance', async () => {
  const normalQuery = mocks.query.getMockImplementation()!;
  mocks.query.mockImplementation(async (sql: string, ...args: unknown[]) => {
    if (sql.includes('select id,created_at,details'))
      return { rows: [{ id: 'existing', same_payload: false }] };
    return normalQuery(sql, ...args);
  });
  const response = await arrive(new Date().toISOString());
  expect(response.status).toBe(409);
  expect((await response.json()).error.code).toBe('ARRIVAL_EVENT_CONFLICT');
});

it('rejects a stale or unscoped pooled arrival without recording it', async () => {
  mocks.poolExecution.mockResolvedValue({
    nextStop: { kind: 'PICKUP', pickupConsignmentIds: [randomUUID()] },
  });
  const response = await arrive(new Date().toISOString());
  expect(response.status).toBe(409);
  expect((await response.json()).error.code).toBe('STOP_SEQUENCE_REQUIRED');
  expect(
    mocks.query.mock.calls.some(([sql]) =>
      sql.includes('insert into app.trip_events'),
    ),
  ).toBe(false);
});
