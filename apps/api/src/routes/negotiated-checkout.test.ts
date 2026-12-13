import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { beforeAll, afterAll, beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  clientQuery: vi.fn(),
  requireBusiness: vi.fn(),
}));
vi.mock('../db.js', async (original) => ({
  ...(await original<typeof import('../db.js')>()),
  pool: { query: mocks.query },
  transaction: async (work: (client: unknown) => Promise<unknown>) =>
    work({ query: mocks.clientQuery }),
}));
vi.mock('../idempotency.js', () => ({
  idempotent: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}));
vi.mock('../http.js', async (original) => ({
  ...(await original<typeof import('../http.js')>()),
  requireBusiness: mocks.requireBusiness,
}));
import offers from './offers.js';
import rfqs from './rfqs.js';
import orders from './orders.js';
import { ApiError, errorHandler } from '../http.js';
const buyer = randomUUID(),
  agreement = randomUUID(),
  orderId = randomUUID();
let base: string, server: ReturnType<ReturnType<typeof express>['listen']>;
let order: Record<string, unknown>;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as typeof req & { actor: unknown }).actor = {
      userId: req.header('x-actor') || 'buyer',
    };
    next();
  });
  app.use(orders, offers, rfqs, errorHandler);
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
  order = {
    id: orderId,
    buyer_business_id: buyer,
    public_ref: 'ORD-EXISTING',
    status: 'CONFIRMED',
  };
  mocks.requireBusiness.mockImplementation(
    async (actor: { userId: string }) => {
      if (actor.userId !== 'buyer')
        throw new ApiError(403, 'FORBIDDEN', 'Buyer membership required');
    },
  );
  mocks.clientQuery.mockImplementation(async (sql: string) => {
    if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
    if (sql.includes('from app.offers') || sql.includes('from app.rfqs'))
      return {
        rows: [
          {
            id: agreement,
            buyer_business_id: buyer,
            status: 'ACCEPTED',
            accepted_version_id: randomUUID(),
          },
        ],
        rowCount: 1,
      };
    if (sql.includes('from app.orders')) return { rows: [order], rowCount: 1 };
    throw new Error(`Unexpected mutation/query: ${sql}`);
  });
  mocks.query.mockResolvedValue({ rows: [order], rowCount: 1 });
});
it.each(['offers', 'rfqs'])(
  'returns the existing %s order for retries with fresh keys without touching stock or destination',
  async (kind) => {
    for (let i = 0; i < 2; i++) {
      const response = await fetch(
        `${base}/${kind}/${agreement}/convert-to-order`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': randomUUID(),
          },
          body: JSON.stringify({ destination: { city: 'New draft address' } }),
        },
      );
      expect(response.status).toBe(200);
      expect((await response.json()).data).toMatchObject({
        ...order,
        conversionReused: true,
      });
    }
    expect(
      mocks.clientQuery.mock.calls.some(([sql]) =>
        /insert |update |delete /i.test(sql),
      ),
    ).toBe(false);
  },
);
it('preserves a cancelled order instead of silently recreating it', async () => {
  order.status = 'CANCELLED';
  const response = await fetch(`${base}/offers/${agreement}/convert-to-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  expect(response.status).toBe(200);
  expect((await response.json()).data.status).toBe('CANCELLED');
});
it.each(['offers', 'rfqs'])(
  'checks buyer authorization before returning an existing %s order',
  async (kind) => {
    const response = await fetch(
      `${base}/${kind}/${agreement}/convert-to-order`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor': 'seller' },
        body: '{}',
      },
    );
    expect(response.status).toBe(403);
    expect(
      mocks.clientQuery.mock.calls.some(([sql]) =>
        sql.includes('from app.orders'),
      ),
    ).toBe(false);
  },
);
it('resolves the durable agreement link under the selected buyer and disables caching', async () => {
  const response = await fetch(
    `${base}/orders/negotiated-checkout?buyerBusinessId=${buyer}&agreementId=${agreement}`,
  );
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect((await response.json()).data).toEqual({
    orderId,
    orderRef: 'ORD-EXISTING',
    status: 'CONFIRMED',
  });
  expect(mocks.query).toHaveBeenCalledWith(
    expect.stringContaining('buyer_business_id=$1'),
    [buyer, agreement],
  );
});
it('returns null for an unconverted agreement', async () => {
  mocks.query.mockResolvedValue({ rows: [], rowCount: 0 });
  const response = await fetch(
    `${base}/orders/negotiated-checkout?buyerBusinessId=${buyer}&agreementId=${agreement}`,
  );
  expect((await response.json()).data).toBeNull();
});
it('denies an unauthorized order lookup before reading orders', async () => {
  const response = await fetch(
    `${base}/orders/negotiated-checkout?buyerBusinessId=${buyer}&agreementId=${agreement}`,
    { headers: { 'x-actor': 'stranger' } },
  );
  expect(response.status).toBe(403);
  expect(mocks.query).not.toHaveBeenCalled();
});
