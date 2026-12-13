import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  clientQuery: vi.fn(),
  transaction: vi.fn(),
  business: vi.fn(),
}));
vi.mock('../db.js', async (original) => ({
  ...(await original<typeof import('../db.js')>()),
  pool: { query: mocks.query },
  transaction: mocks.transaction,
}));
vi.mock('../http.js', async (original) => ({
  ...(await original<typeof import('../http.js')>()),
  requireBusiness: mocks.business,
}));
import routes from './destination-changes.js';
import { errorHandler } from '../http.js';
let server: ReturnType<ReturnType<typeof express>['listen']>, base: string;
const businessId = randomUUID(),
  tripId = randomUUID();
const input = {
  businessId,
  expectedTripVersion: 3,
  reason: 'The saved legacy stops contradict this actual booked trip.',
  acknowledgeInvalidation: true,
};
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    Object.assign(req, { actor: { userId: 'actor', sessionId: 'session' } });
    next();
  });
  app.use('/api/v1', routes, errorHandler);
  server = app.listen(0);
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});
afterAll(async () => {
  server.close();
  await once(server, 'close');
});
beforeEach(() => {
  vi.clearAllMocks();
  mocks.business.mockResolvedValue(undefined);
  mocks.query.mockResolvedValue({ rows: [{ id: tripId }] });
  mocks.transaction.mockImplementation((run) =>
    run({ query: mocks.clientQuery }),
  );
});
const post = (path: string, body: unknown) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
it('requires explicit acknowledgement before executing a reset', async () => {
  expect(
    (
      await post(`/trips/${tripId}/route/remediate`, {
        ...input,
        acknowledgeInvalidation: false,
      })
    ).status,
  ).toBe(400);
  expect(mocks.transaction).not.toHaveBeenCalled();
});
it('binds a reset to the selected Fleet business, even when the actor owns another business', async () => {
  mocks.query.mockResolvedValue({ rows: [] });
  expect((await post(`/trips/${tripId}/route/remediate`, input)).status).toBe(
    404,
  );
  expect(mocks.query).toHaveBeenCalledWith(
    'select id from app.trips where id=$1 and owner_business_id=$2',
    [tripId, businessId],
  );
  expect(mocks.transaction).not.toHaveBeenCalled();
});
it('passes only the versioned reset to the restricted transaction', async () => {
  mocks.clientQuery.mockResolvedValue({
    rows: [{ data: { tripId, version: 4, requiresRoadReplan: true } }],
  });
  const result = await post(`/trips/${tripId}/route/remediate`, input);
  expect(result.status).toBe(200);
  expect(result.headers.get('cache-control')).toBe('private, no-store');
  expect(mocks.clientQuery).toHaveBeenCalledWith(
    'select app.remediate_predeparture_route($1,$2,$3) as data',
    [tripId, 3, input.reason],
  );
});
it('returns a stable handover conflict without leaking raw database messages', async () => {
  mocks.clientQuery.mockRejectedValue(new Error('ADDRESS_HANDOVER_BLOCKED'));
  const result = await post(`/trips/${tripId}/route/remediate`, input);
  expect(result.status).toBe(409);
  expect((await result.json()).error.code).toBe('ADDRESS_HANDOVER_BLOCKED');
});
it('requires business identity on the read-only trip audit', async () => {
  expect(
    (await fetch(`${base}/trips/${tripId}/route/address-audit`)).status,
  ).toBe(400);
  expect(mocks.transaction).not.toHaveBeenCalled();
});
