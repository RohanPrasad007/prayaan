import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  client: vi.fn(),
  transaction: vi.fn(),
  business: vi.fn(),
  snapshot: vi.fn(),
  road: vi.fn(),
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
vi.mock('../operational-location-snapshot.js', async (original) => ({
  ...(await original<typeof import('../operational-location-snapshot.js')>()),
  bookingLocationSnapshot: mocks.snapshot,
}));
vi.mock('../road-routing.js', async (original) => ({
  ...(await original<typeof import('../road-routing.js')>()),
  roadRoute: mocks.road,
}));
import router from './fleet-corridors.js';
import { ApiError, errorHandler } from '../http.js';
let server: ReturnType<ReturnType<typeof express>['listen']>, base: string;
const businessId = randomUUID(),
  id = randomUUID(),
  originId = randomUUID(),
  destinationId = randomUUID();
const input = {
  fleetBusinessId: businessId,
  origin: { locationId: originId, version: 2 },
  destination: { locationId: destinationId, version: 4 },
  radiusM: 1000,
};
const gate = {
  city: 'Jaipur',
  latitude: 26.9,
  longitude: 75.8,
  confirmationStatus: 'USER_CONFIRMED',
};
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    Object.assign(req, { actor: { userId: 'actor', sessionId: 'session' } });
    next();
  });
  app.use('/api/v1', router, errorHandler);
  server = app.listen(0);
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});
afterAll(async () => {
  server.close();
  await once(server, 'close');
});
beforeEach(() => {
  vi.resetAllMocks();
  mocks.business.mockResolvedValue(undefined);
  mocks.transaction.mockImplementation((run) => run({ query: mocks.client }));
  mocks.snapshot.mockResolvedValue(gate);
  mocks.client.mockResolvedValue({ rows: [{ id, version: 1 }] });
});
const send = (path: string, method = 'GET', body?: unknown) =>
  fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
it('reads only selected business corridors and disables shared caching', async () => {
  mocks.query.mockResolvedValue({ rows: [] });
  const response = await send(`/fleet/corridors?businessId=${businessId}`);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(mocks.query.mock.calls[0]![1]).toEqual([businessId]);
  expect(mocks.business).toHaveBeenCalledWith(
    expect.anything(),
    businessId,
    'FLEET_OPERATOR',
  );
});
it('requires an explicit selected business and owner permission for writes', async () => {
  expect((await send('/fleet/corridors')).status).toBe(400);
  mocks.business.mockRejectedValue(
    new ApiError(403, 'FORBIDDEN', 'Owner required'),
  );
  expect((await send('/fleet/corridors', 'POST', input)).status).toBe(403);
  expect(mocks.transaction).not.toHaveBeenCalled();
});
it('resolves exact operating-base versions server-side before insertion', async () => {
  expect((await send('/fleet/corridors', 'POST', input)).status).toBe(201);
  expect(mocks.snapshot).toHaveBeenNthCalledWith(
    1,
    expect.anything(),
    businessId,
    'OPERATING_BASE',
    input.origin,
  );
  expect(mocks.snapshot).toHaveBeenNthCalledWith(
    2,
    expect.anything(),
    businessId,
    'OPERATING_BASE',
    input.destination,
  );
  expect(mocks.business).toHaveBeenCalledWith(
    expect.anything(),
    businessId,
    'FLEET_OPERATOR',
    true,
  );
  expect(mocks.client.mock.calls[0]![1]).toContain(JSON.stringify(gate));
});
it('rejects spoofed provenance and a same-base directed corridor', async () => {
  expect(
    (
      await send('/fleet/corridors', 'POST', {
        ...input,
        origin: { ...input.origin, latitude: 26.9 },
      })
    ).status,
  ).toBe(400);
  expect(
    (
      await send('/fleet/corridors', 'POST', {
        ...input,
        destination: input.origin,
      })
    ).status,
  ).toBe(400);
  expect(mocks.transaction).not.toHaveBeenCalled();
});
it('does not silently replace an existing canonical pair after retry', async () => {
  mocks.client.mockRejectedValue(
    Object.assign(new Error('unique'), { code: '23505' }),
  );
  const response = await send('/fleet/corridors', 'POST', input);
  expect(response.status).toBe(409);
  expect((await response.json()).error.code).toBe('CORRIDOR_EXISTS');
});
it('rejects stale corridor edits before resolving new gates', async () => {
  mocks.client.mockResolvedValue({ rows: [{ id, version: 3 }] });
  expect(
    (
      await send(`/fleet/corridors/${id}`, 'PATCH', {
        ...input,
        expectedVersion: 2,
      })
    ).status,
  ).toBe(409);
  expect(mocks.snapshot).not.toHaveBeenCalled();
});
it('does not edit a corridor belonging to another selected business', async () => {
  mocks.client.mockResolvedValue({ rows: [] });
  expect(
    (
      await send(`/fleet/corridors/${id}`, 'PATCH', {
        ...input,
        expectedVersion: 1,
      })
    ).status,
  ).toBe(404);
  expect(mocks.client.mock.calls[0]![1]).toEqual([id, businessId]);
});
it('requires business and expected version for delete and rejects a concurrent change', async () => {
  expect((await send(`/fleet/corridors/${id}`, 'DELETE')).status).toBe(400);
  mocks.query.mockResolvedValue({ rowCount: 0, rows: [] });
  expect(
    (
      await send(
        `/fleet/corridors/${id}?businessId=${businessId}&expectedVersion=2`,
        'DELETE',
      )
    ).status,
  ).toBe(409);
  expect(mocks.query.mock.calls[0]![1]).toEqual([id, businessId, 2]);
  mocks.query.mockResolvedValue({ rowCount: 1, rows: [{ id }] });
  expect(
    (
      await send(
        `/fleet/corridors/${id}?businessId=${businessId}&expectedVersion=2`,
        'DELETE',
      )
    ).status,
  ).toBe(204);
});
it('keeps legacy city-only coverage unavailable instead of substituting coordinates', async () => {
  mocks.query.mockResolvedValue({ rows: [{ id, version: 1 }] });
  const response = await send(
    `/fleet/corridors/${id}/road-route?businessId=${businessId}`,
  );
  expect((await response.json()).data).toMatchObject({
    status: 'UNAVAILABLE',
    reason: 'CONFIRMED_BASES_REQUIRED',
  });
  expect(mocks.road).not.toHaveBeenCalled();
});
it('reports provider failure without a fabricated route', async () => {
  mocks.query.mockResolvedValue({
    rows: [
      {
        id,
        version: 2,
        origin_location: gate,
        destination_location: { ...gate, latitude: 27 },
      },
    ],
  });
  mocks.road.mockRejectedValue(new Error('quota'));
  const response = await send(
    `/fleet/corridors/${id}/road-route?businessId=${businessId}`,
  );
  expect((await response.json()).data).toEqual({
    status: 'UNAVAILABLE',
    reason: 'PROVIDER_UNAVAILABLE',
    corridorId: id,
    corridorVersion: 2,
  });
});
it('rejects a preview calculated against a concurrently edited/deleted corridor', async () => {
  mocks.query
    .mockResolvedValueOnce({
      rows: [
        {
          id,
          version: 2,
          origin_location: gate,
          destination_location: { ...gate, latitude: 27 },
        },
      ],
    })
    .mockResolvedValueOnce({ rows: [{ version: 3 }] });
  mocks.road.mockResolvedValue({ distanceM: 4200, provider: 'GEOAPIFY' });
  expect(
    (await send(`/fleet/corridors/${id}/road-route?businessId=${businessId}`))
      .status,
  ).toBe(409);
});
