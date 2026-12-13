import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { beforeAll, afterAll, beforeEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ query: vi.fn(), road: vi.fn() }));
vi.mock('../db.js', async (original) => ({
  ...(await original<typeof import('../db.js')>()),
  pool: { query: mock.query },
}));
vi.mock('../road-routing.js', async (original) => ({
  ...(await original<typeof import('../road-routing.js')>()),
  roadRoute: mock.road,
}));
import routes from './freight.js';
import { errorHandler } from '../http.js';
const id = randomUUID(),
  gates = {
    origin: { latitude: 26.9, longitude: 75.8, sourceLocationVersion: 2 },
    destination: { latitude: 28.6, longitude: 77.2, sourceLocationVersion: 4 },
  };
let server: ReturnType<ReturnType<typeof express>['listen']>, base: string;
beforeAll(async () => {
  const app = express();
  app.use(routes, errorHandler);
  server = app.listen(0);
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/consignments/${id}/road-route`;
});
afterAll(async () => {
  server.close();
  await once(server, 'close');
});
beforeEach(() => {
  vi.resetAllMocks();
  mock.query.mockResolvedValue({ rows: [gates] });
  mock.road.mockResolvedValue({
    distanceM: 300000,
    durationSeconds: 15000,
    provider: 'GEOAPIFY',
    profile: 'drive',
    observedAt: '2026-12-10T10:00:00Z',
    truckSafe: false,
  });
});
it('retains private caching and current provider provenance without repricing', async () => {
  const response = await fetch(base);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect((await response.json()).data).toMatchObject({
    status: 'AVAILABLE',
    distanceM: 300000,
    provider: 'GEOAPIFY',
    truckSafe: false,
  });
  expect(mock.query).toHaveBeenCalledTimes(2);
});
it('rejects booked gates changed while the provider was calculating', async () => {
  mock.query.mockResolvedValueOnce({ rows: [gates] }).mockResolvedValueOnce({
    rows: [
      {
        ...gates,
        destination: { ...gates.destination, sourceLocationVersion: 5 },
      },
    ],
  });
  const response = await fetch(base);
  expect(response.status).toBe(409);
  expect((await response.json()).error.code).toBe('STALE_BOOKED_GATES');
});
it('does not call providers for inaccessible cargo or missing coordinates', async () => {
  mock.query.mockResolvedValueOnce({ rows: [] });
  expect((await fetch(base)).status).toBe(404);
  mock.query.mockResolvedValue({
    rows: [{ origin: { city: 'Jaipur' }, destination: gates.destination }],
  });
  expect((await (await fetch(base)).json()).data).toMatchObject({
    status: 'UNAVAILABLE',
    reason: 'COORDINATES_MISSING',
  });
  expect(mock.road).not.toHaveBeenCalled();
});
it('does not substitute a distance when the provider rejects quota or fails', async () => {
  mock.road.mockRejectedValue(new Error('quota'));
  const response = await fetch(base);
  expect(response.status).toBe(200);
  expect((await response.json()).data).toEqual({
    status: 'UNAVAILABLE',
    reason: 'PROVIDER_UNAVAILABLE',
  });
});
