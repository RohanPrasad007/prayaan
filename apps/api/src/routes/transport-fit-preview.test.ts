import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ query: vi.fn(), requireBusiness: vi.fn() }));
vi.mock('../db.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../db.js')>()),
  pool: { query: mocks.query },
}));
vi.mock('../http.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../http.js')>()),
  requireBusiness: mocks.requireBusiness,
}));

import dispatch from './dispatch.js';
import { errorHandler } from '../http.js';

const requestId = randomUUID();
const businessId = randomUUID();
const otherBusinessId = randomUUID();
const consignmentId = randomUUID();
const vehicleId = randomUUID();
const cargo = {
  id: requestId,
  status: 'OPEN',
  owner_business_id: businessId,
  consignment_id: consignmentId,
  version: 2,
  packing_version: 1,
  weight_kg: '240',
  volume_m3: '4.8',
  required_body_type: null,
  requires_refrigeration: false,
  is_hazmat: false,
  max_package_length_m: null,
};
const vehicle = {
  id: vehicleId,
  status: 'AVAILABLE',
  body_type: 'CLOSED',
  body_type_code: null,
  refrigerated: false,
  hazmat_permitted: false,
  max_cargo_length_m: null,
  payload_kg: '500',
  volume_m3: '5',
  manual_review_ready: true,
  verification_status: 'VERIFIED',
  reserved_in_window: null,
  planned_window_conflict: null,
  held_in_window: null,
};
let server: ReturnType<ReturnType<typeof express>['listen']>;
let base: string;

beforeAll(async () => {
  const app = express();
  app.use((request, _response, next) => {
    (request as typeof request & { actor: unknown }).actor = {
      userId: 'test-user',
    };
    next();
  });
  app.use('/api/v1', dispatch);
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
  mocks.requireBusiness.mockResolvedValue(undefined);
  mocks.query.mockImplementation(async (sql: string) => {
    if (sql.includes('from app.transport_requests r'))
      return { rows: [cargo], rowCount: 1 };
    if (sql.includes('from app.vehicles v'))
      return { rows: [vehicle], rowCount: 1 };
    throw new Error(`Unexpected query: ${sql}`);
  });
});

it('returns a private advisory snapshot for the selected Fleet business', async () => {
  const response = await fetch(
    `${base}/api/v1/transport-requests/${requestId}/vehicle-fit-preview?businessId=${businessId}`,
  );
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect((await response.json()).data).toMatchObject({
    requestId,
    cargoVersion: 2,
    packingVersion: 1,
    binding: false,
    candidates: [
      {
        vehicleId,
        staticChecksPassed: true,
        binding: false,
        windowAssessment: 'NOT_CHECKED',
        physicalFitReviewRequired: true,
        scheduleAndReservationReviewRequired: true,
      },
    ],
  });
  expect(mocks.requireBusiness).toHaveBeenCalledWith(
    expect.anything(),
    businessId,
    'FLEET_OPERATOR',
  );
});
it('does not treat pending manual review as explicit Admin vehicle approval', async () => {
  mocks.query.mockImplementation(async (sql: string) =>
    sql.includes('from app.transport_requests r')
      ? { rows: [cargo] }
      : { rows: [{ ...vehicle, verification_status: 'MANUAL_REVIEW' }] },
  );
  const response = await fetch(
    `${base}/api/v1/transport-requests/${requestId}/vehicle-fit-preview?businessId=${businessId}`,
  );
  expect(response.status).toBe(200);
  const data = (await response.json()).data;
  expect(data.candidates[0]).toMatchObject({
    staticChecksPassed: false,
    reasons: ['VEHICLE_DOCUMENT_REVIEW_REQUIRED'],
    binding: false,
  });
});

it('does not expose a targeted request through another Fleet business', async () => {
  const response = await fetch(
    `${base}/api/v1/transport-requests/${requestId}/vehicle-fit-preview?businessId=${otherBusinessId}`,
  );
  expect(response.status).toBe(404);
  expect(
    mocks.query.mock.calls.some(([sql]) =>
      String(sql).includes('from app.vehicles v'),
    ),
  ).toBe(false);
});

it('reports a recorded window conflict without creating a hold', async () => {
  const read = mocks.query.getMockImplementation()!;
  mocks.query.mockImplementation(async (sql: string, params: unknown[]) =>
    sql.includes('from app.vehicles v')
      ? {
          rows: [
            {
              ...vehicle,
              reserved_in_window: true,
              planned_window_conflict: false,
              held_in_window: false,
            },
          ],
          rowCount: 1,
        }
      : read(sql, params),
  );
  const start = '2026-12-10T10:00:00+05:30';
  const end = '2026-12-10T18:00:00+05:30';
  const response = await fetch(
    `${base}/api/v1/transport-requests/${requestId}/vehicle-fit-preview?businessId=${businessId}&plannedStartAt=${encodeURIComponent(start)}&plannedEndAt=${encodeURIComponent(end)}`,
  );
  expect(response.status).toBe(200);
  expect((await response.json()).data).toMatchObject({
    window: { plannedStartAt: start, plannedEndAt: end },
    binding: false,
    candidates: [{ windowAssessment: 'RECORDED_CONFLICT', binding: false }],
  });
  expect(
    mocks.query.mock.calls.find(([sql]) =>
      String(sql).includes('from app.vehicles v'),
    )?.[1],
  ).toEqual([businessId, start, end]);
});

it('rejects a preview if the cargo changes during the vehicle read', async () => {
  let requestReads = 0;
  mocks.query.mockImplementation(async (sql: string) => {
    if (sql.includes('from app.transport_requests r')) {
      requestReads += 1;
      return {
        rows: [{ ...cargo, version: requestReads === 1 ? 2 : 3 }],
        rowCount: 1,
      };
    }
    if (sql.includes('from app.vehicles v'))
      return { rows: [vehicle], rowCount: 1 };
    throw new Error(`Unexpected query: ${sql}`);
  });
  const response = await fetch(
    `${base}/api/v1/transport-requests/${requestId}/vehicle-fit-preview?businessId=${businessId}`,
  );
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({
    error: { code: 'STALE_REQUEST' },
  });
  expect(requestReads).toBe(2);
});

it('checks packing-derived length before seller readiness and explains missing vehicle length', async () => {
  mocks.query.mockImplementation(async (sql: string) => {
    if (sql.includes('from app.transport_requests r')) {
      return { rows: [{ ...cargo, max_package_length_m: '0.8' }], rowCount: 1 };
    }
    if (sql.includes('from app.vehicles v'))
      return { rows: [vehicle], rowCount: 1 };
    throw new Error('Unexpected query');
  });
  const response = await fetch(
    `${base}/api/v1/transport-requests/${requestId}/vehicle-fit-preview?businessId=${businessId}`,
  );
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(mocks.query.mock.calls[0]?.[0]).toContain(
    'app.consignment_packing_versions',
  );
  expect(mocks.query.mock.calls[0]?.[0]).toContain(
    'pv.version=c.packing_version',
  );
  expect(body.data.candidates[0].staticChecksPassed).toBe(false);
  expect(body.data.candidates[0].reasons).toContain(
    'VEHICLE_CARGO_LENGTH_REQUIRED',
  );
});
