import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  requireBusiness: vi.fn(),
  complete: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock('../db.js', async (original) => ({
  ...(await original<typeof import('../db.js')>()),
  pool: { query: mocks.query },
  transaction: mocks.transaction,
}));
vi.mock('../http.js', async (original) => ({
  ...(await original<typeof import('../http.js')>()),
  requireBusiness: mocks.requireBusiness,
}));
vi.mock('../complete-vehicle-length.js', () => ({
  completeMissingVehicleLength: mocks.complete,
}));
import fleet from './fleet.js';
import { errorHandler } from '../http.js';
import { ApiError } from '../errors.js';
const vehicle = '911bbefb-9b0e-4972-887a-9ed5c10545d1';
const body = {
  maxCargoLengthM: 5.5,
  auditNote: 'Measured length and reviewed all current assigned cargo.',
  measuredAndReviewed: true,
};
let server: ReturnType<ReturnType<typeof express>['listen']>;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    Object.assign(req, { actor: { userId: 'actor' } });
    next();
  });
  app.use('/api/v1', fleet);
  app.use(errorHandler);
  server = app.listen(0);
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/vehicles/${vehicle}/complete-cargo-length`;
});
afterAll(async () => {
  server.close();
  await once(server, 'close');
});
beforeEach(() => {
  vi.clearAllMocks();
  mocks.query.mockResolvedValue({ rows: [{ owner_business_id: 'fleet' }] });
  mocks.requireBusiness.mockResolvedValue(undefined);
  mocks.transaction.mockImplementation((run) => run('client'));
  mocks.complete.mockResolvedValue({ id: vehicle, max_cargo_length_m: 5.5 });
});
const send = (data: unknown) =>
  fetch(base, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
  });
it('requires saved-owner write membership before any completion', async () => {
  mocks.requireBusiness.mockRejectedValue(
    new ApiError(403, 'FORBIDDEN', 'No write access'),
  );
  expect((await send(body)).status).toBe(403);
  expect(mocks.requireBusiness).toHaveBeenCalledWith(
    { userId: 'actor' },
    'fleet',
    'FLEET_OPERATOR',
    true,
  );
  expect(mocks.transaction).not.toHaveBeenCalled();
});
it('rejects extra specifications and missing consent before database work', async () => {
  expect((await send({ ...body, payloadKg: 20000 })).status).toBe(400);
  expect((await send({ ...body, measuredAndReviewed: false })).status).toBe(
    400,
  );
  expect(mocks.query).not.toHaveBeenCalled();
});
it('uses a transaction and authenticated actor', async () => {
  expect((await send(body)).status).toBe(200);
  expect(mocks.complete).toHaveBeenCalledWith(
    'client',
    vehicle,
    'fleet',
    'actor',
    body,
  );
  expect(mocks.transaction).toHaveBeenCalledOnce();
});
it('returns pre-departure refusal without fallback updates', async () => {
  mocks.complete.mockRejectedValue(
    new ApiError(409, 'TRIP_ALREADY_STARTED', 'Trip started'),
  );
  const result = await send(body);
  expect(result.status).toBe(409);
  expect((await result.json()).error.code).toBe('TRIP_ALREADY_STARTED');
  expect(mocks.query).toHaveBeenCalledOnce();
});

it.each([
  [0, false, false, null, false, false],
  [1, true, false, null, true, true],
  [1, false, false, null, true, false],
  [1, true, true, null, true, false],
  [2, true, false, null, true, false],
  [1, true, false, '5.50', true, false],
])(
  'returns vehicle-specific edit state for count=%s, predeparture=%s, loaded=%s, length=%s',
  async (count, predeparture, loaded, length, locked, available) => {
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql.includes('select * from app.vehicles'))
        return {
          rows: [
            {
              id: vehicle,
              owner_business_id: 'fleet',
              max_cargo_length_m: length,
            },
          ],
        };
      if (sql.includes('manual_vehicle_ready'))
        return { rows: [{ ready: true, checked_at: 'now' }] };
      expect(sql).toContain('a.vehicle_id=$1');
      expect(sql).toContain(
        "t.status in ('AWAITING_ACK','ACKNOWLEDGED','IN_PROGRESS')",
      );
      expect(sql).not.toContain('limit 100');
      return {
        rows: [
          {
            active_count: count,
            before_departure: predeparture,
            loading_recorded: loaded,
          },
        ],
      };
    });
    const response = await fetch(base.replace('/complete-cargo-length', ''));
    expect(response.status).toBe(200);
    expect((await response.json()).data).toMatchObject({
      specificationEditLocked: locked,
      missingLengthCompletionAvailable: available,
    });
    expect(mocks.requireBusiness).toHaveBeenCalledWith(
      { userId: 'actor' },
      'fleet',
      'FLEET_OPERATOR',
    );
  },
);
it('does not return an editable default when assignment assessment is malformed', async () => {
  mocks.query.mockImplementation(async (sql: string) => {
    if (sql.includes('select * from app.vehicles'))
      return {
        rows: [
          { id: vehicle, owner_business_id: 'fleet', max_cargo_length_m: null },
        ],
      };
    if (sql.includes('manual_vehicle_ready'))
      return { rows: [{ ready: true }] };
    return { rows: [] };
  });
  const response = await fetch(base.replace('/complete-cargo-length', ''));
  expect(response.status).toBe(503);
  expect((await response.json()).error.code).toBe(
    'VEHICLE_EDIT_STATE_UNAVAILABLE',
  );
});
