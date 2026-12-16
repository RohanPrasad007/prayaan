import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { beforeAll, afterAll, beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ query: vi.fn(), requireBusiness: vi.fn() }));
vi.mock('../db.js', async (original) => ({
  ...(await original<typeof import('../db.js')>()),
  pool: { query: mocks.query },
}));
vi.mock('../order-journey.js', () => ({
  readOrderJourney: vi.fn(async () => []),
}));
vi.mock('../http.js', async (original) => ({
  ...(await original<typeof import('../http.js')>()),
  requireBusiness: mocks.requireBusiness,
}));
import orders from './orders.js';
import { ApiError, errorHandler } from '../http.js';
import { orderPaymentSummary } from '../order-payment-view.js';
const buyer = '550e8400-e29b-41d4-a716-446655440001',
  seller = '550e8400-e29b-41d4-a716-446655440002',
  otherSeller = '550e8400-e29b-41d4-a716-446655440003',
  id = '550e8400-e29b-41d4-a716-446655440004';
const order = {
  id,
  buyer_business_id: buyer,
  public_ref: 'ORD-SCOPE',
  status: 'DELIVERED',
  goods_subtotal_minor: '200000',
  freight_total_minor: '10000',
  total_minor: '210000',
  advance_due_minor: '42000',
  charges_minor: '0',
};
const items = [
  { id: 'a', seller_business_id: seller, line_total_minor: '20000' },
  { id: 'b', seller_business_id: otherSeller, line_total_minor: '180000' },
];
const records = [
  {
    id: 'advance',
    purpose: 'ADVANCE',
    status: 'SUCCEEDED_DEMO',
    demo: true,
    amount_minor: '80000',
    transaction_reference: 'PRIVATE-WHOLE-ORDER',
  },
];
let freightRows: Record<string, any>[] = [];
let base: string, server: ReturnType<ReturnType<typeof express>['listen']>;
beforeAll(async () => {
  const app = express();
  app.use((req, _res, next) => {
    (req as any).actor = { userId: req.header('x-actor') ?? 'dual' };
    next();
  });
  app.use(orders, errorHandler);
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
  freightRows = items.map((i) => ({
    id: i.id,
    status: 'READY',
    accepted_estimate_id: 'quote-' + i.id,
    accepted_amount_minor: '5000',
  }));
  mocks.requireBusiness.mockImplementation(
    async (actor: { userId: string }, business: string) => {
      if (
        actor.userId === 'outsider' ||
        (business !== buyer && business !== seller)
      )
        throw new ApiError(403, 'FORBIDDEN', 'Not a member');
    },
  );
  mocks.query.mockImplementation(async (sql: string, params: any[]) => {
    if (sql.includes('from app.orders o where'))
      return { rows: [order], rowCount: 1 };
    if (sql.startsWith('select 1 from app.business_memberships'))
      return {
        rows: params[1] === 'dual' ? [{}] : [],
        rowCount: params[1] === 'dual' ? 1 : 0,
      };
    if (sql.startsWith('select i.*')) {
      const own = sql.includes('join app.business_memberships');
      const rows = own
        ? params[1] === 'outsider'
          ? []
          : items.filter((i) => i.seller_business_id === (params[2] ?? seller))
        : items;
      return { rows, rowCount: rows.length };
    }
    if (sql.includes('accepted.id as accepted_estimate_id'))
      return { rows: freightRows, rowCount: freightRows.length };
    if (sql.includes('from app.consignments c')) {
      const own = sql.includes('join app.business_memberships m');
      const rows = (
        own
          ? items.filter(
              (i) =>
                params[1] !== 'outsider' &&
                i.seller_business_id === (params[2] ?? seller),
            )
          : items
      ).map((i) => ({
        id: i.id,
        seller_business_id: i.seller_business_id,
        status: freightRows.find((r) => r.id === i.id)?.status ?? 'READY',
        delivery_code_state: {
          consignmentId: i.id,
          challengeId: '550e8400-e29b-41d4-a716-446655440031',
          tripId: '550e8400-e29b-41d4-a716-446655440032',
          issuedAt: '2026-12-14T00:00:00Z',
          expiresAt: '2026-12-14T00:05:00Z',
          reissueAt: '2026-12-14T00:01:00Z',
          serverNow: '2026-12-14T00:00:10Z',
          codeState: 'ACTIVE',
        },
        goods_subtotal_minor: i.line_total_minor,
        freight_total_minor: own ? '0' : '5000',
        origin: { city: 'Pune' },
        destination: { city: 'Delhi' },
      }));
      return { rows, rowCount: rows.length };
    }
    if (sql.includes('from app.order_payment_records'))
      return { rows: records, rowCount: records.length };
    if (sql.includes('select o.* from app.orders o'))
      return { rows: [], rowCount: 0 };
    if (sql.includes('select distinct o.id')) return { rows: [], rowCount: 0 };
    throw new Error(`Unexpected query ${sql}`);
  });
});
it('restricts the selected seller even when the same actor belongs to the buyer; never queries whole-order payments', async () => {
  const response = await fetch(`${base}/orders/${id}?businessId=${seller}`);
  expect(response.status).toBe(200);
  const { data } = await response.json();
  expect(data).toMatchObject({
    financialScope: 'SELLER_GOODS',
    freightView: { state: 'WITHHELD', amountMinor: null },
    freight_total_minor: null,
    landedTotalMinor: null,
    goods_subtotal_minor: '20000',
    total_minor: '20000',
    advance_due_minor: null,
    paymentSummary: null,
    paymentRecords: [],
    advancePaymentRecord: null,
    balancePaymentRecord: null,
  });
  expect(data.items).toHaveLength(1);
  expect(data.consignments[0].advance_due_minor).toBeNull();
  expect(data.consignments[0].freightView).toEqual({
    state: 'WITHHELD',
    amountMinor: null,
    estimateId: null,
  });
  expect(data.consignments[0].freight_total_minor).toBeNull();
  expect(
    mocks.query.mock.calls.some(([sql]) =>
      sql.includes('accepted.id as accepted_estimate_id'),
    ),
  ).toBe(false);
  expect(JSON.stringify(data)).not.toContain('PRIVATE-WHOLE-ORDER');
  expect(
    mocks.query.mock.calls.some(([sql]) =>
      sql.includes('order_payment_records'),
    ),
  ).toBe(false);
  expect(
    mocks.query.mock.calls
      .filter(([sql]) => sql.includes('join app.business_memberships m'))
      .every(([, params]) => params[2] === seller),
  ).toBe(true);
});
it('preserves buyer whole-order totals and exact remaining simulation readback', async () => {
  const response = await fetch(`${base}/orders/${id}?businessId=${buyer}`);
  expect(response.status).toBe(200);
  const { data } = await response.json();
  expect(data.items).toHaveLength(2);
  expect(data.paymentRecords).toHaveLength(1);
  expect(data.paymentSummary).toMatchObject({
    basis: 'SIMULATION_ONLY',
    state: 'AVAILABLE',
    totalMinor: '210000',
    recordedAdvanceMinor: '80000',
    remainingMinor: '130000',
    balanceDueMinor: '130000',
  });
  expect(data.financialScope).toBe('BUYER_ORDER');
});
it('keeps the authorized legacy seller response private when businessId is omitted', async () => {
  const response = await fetch(`${base}/orders/${id}`, {
    headers: { 'x-actor': 'seller' },
  });
  expect(response.status).toBe(200);
  const { data } = await response.json();
  expect(data.paymentRecords).toEqual([]);
  expect(data.financialScope).toBe('SELLER_GOODS');
});
it.each([`?businessId=${otherSeller}`, '?businessId=invalid'])(
  'rejects a foreign or invalid selected business %s',
  async (suffix) => {
    expect((await fetch(`${base}/orders/${id}${suffix}`)).status).toBe(
      suffix.includes('invalid') ? 400 : 403,
    );
  },
);
it('denies an outsider without a selected business', async () => {
  expect(
    (
      await fetch(`${base}/orders/${id}`, {
        headers: { 'x-actor': 'outsider' },
      })
    ).status,
  ).toBe(404);
});
it('scopes both lists to the selected business instead of hydrating foreign buyer totals', async () => {
  const response = await fetch(`${base}/orders?businessId=${seller}`);
  expect(response.status).toBe(200);
  const calls = mocks.query.mock.calls;
  expect(
    calls.find(([sql]) => sql.includes('select o.* from app.orders o'))?.[1],
  ).toEqual(['dual', null, seller]);
  expect(
    calls.find(([sql]) => sql.includes('select distinct o.id'))?.[1],
  ).toEqual(['dual', seller]);
});
it('does not deduct a scheduled but unrecorded advance; a real zero record remains a record', () => {
  expect(orderPaymentSummary(order, [])).toMatchObject({
    remainingMinor: '210000',
    balanceDueMinor: null,
    recordedAdvanceMinor: null,
    scheduledBalanceMinor: '168000',
  });
  expect(
    orderPaymentSummary(order, [{ ...records[0]!, amount_minor: '0' }]),
  ).toMatchObject({
    remainingMinor: '210000',
    balanceDueMinor: '210000',
    recordedAdvanceMinor: '0',
  });
});
it('subtracts both successful simulation receipts, preserving exact paise after accepted freight changes', () => {
  expect(
    orderPaymentSummary({ ...order, total_minor: '210001' }, [
      ...records,
      {
        id: 'balance',
        purpose: 'BALANCE',
        status: 'SUCCEEDED_DEMO',
        demo: true,
        amount_minor: '130001',
      },
    ]),
  ).toMatchObject({
    remainingMinor: '0',
    recordedBalanceMinor: '130001',
    balanceDueMinor: null,
  });
});
it.each(['FAILED_DEMO', 'CONFIRMED', 'PAYEE_CONFIRMED', 'CREATED_DEMO'])(
  'never counts %s as simulation receipt or bank settlement',
  (status) => {
    expect(
      orderPaymentSummary(order, [{ ...records[0]!, status }]).remainingMinor,
    ).toBe('210000');
  },
);
it('does not count non-demo records and never clamps inconsistent payments into a zero balance', () => {
  expect(
    orderPaymentSummary(order, [{ ...records[0]!, demo: false }])
      .recordedAdvanceMinor,
  ).toBeNull();
  for (const recordsForTest of [
    [{ ...records[0]!, amount_minor: '300000' }],
    [...records, records[0]!],
    [{ ...records[0]!, purpose: 'BALANCE' }],
  ])
    expect(orderPaymentSummary(order, recordsForTest)).toMatchObject({
      state: 'INCONSISTENT',
      remainingMinor: null,
      balanceDueMinor: null,
    });
});
it('retains bigint precision and rejects invalid or unsafe numeric money', () => {
  expect(
    orderPaymentSummary(
      { ...order, total_minor: '900719925474099301', advance_due_minor: '1' },
      [],
    ).remainingMinor,
  ).toBe('900719925474099301');
  expect(
    orderPaymentSummary({ ...order, total_minor: 9007199254740992 }, []).state,
  ).toBe('INCONSISTENT');
});

it('applies the same seller projection to public-reference lookup', async () => {
  const response = await fetch(`${base}/orders/ORD-SCOPE?businessId=${seller}`);
  expect(response.status).toBe(200);
  expect((await response.json()).data.paymentRecords).toEqual([]);
});
it('returns no order when an authorized selected business is not an order party', async () => {
  mocks.requireBusiness.mockResolvedValueOnce(undefined);
  const response = await fetch(
    `${base}/orders/${id}?businessId=550e8400-e29b-41d4-a716-446655440099`,
  );
  expect(response.status).toBe(404);
});

it.each([
  'unknown',
  'estimated',
  'accepted-positive',
  'accepted-zero',
  'cancelled',
] as const)(
  'projects buyer freight as %s without rewriting historical totals or receipts',
  async (kind) => {
    if (kind === 'unknown') freightRows[0] = { id: 'a', status: 'READY' };
    if (kind === 'estimated')
      freightRows[0] = {
        id: 'a',
        status: 'READY',
        estimated_estimate_id: 'proposal',
        estimated_amount_minor: '7000',
      };
    if (kind === 'accepted-zero')
      freightRows = freightRows.map((r) => ({
        ...r,
        accepted_amount_minor: '0',
      }));
    if (kind === 'cancelled')
      freightRows = freightRows.map((r) => ({ ...r, status: 'CANCELLED' }));
    const response = await fetch(`${base}/orders/${id}?businessId=${buyer}`);
    expect(response.status).toBe(200);
    const { data } = await response.json();
    const states = {
      unknown: 'UNKNOWN',
      estimated: 'ESTIMATED',
      'accepted-positive': 'ACCEPTED',
      'accepted-zero': 'ACCEPTED',
      cancelled: 'NOT_REQUIRED',
    };
    expect(data.freightView.state).toBe(states[kind]);
    expect(data.freightView.amountMinor).toBe(
      kind === 'accepted-zero'
        ? '0'
        : kind === 'accepted-positive'
          ? '10000'
          : kind === 'estimated'
            ? '12000'
            : null,
    );
    expect(data.freight_total_minor).toBe(
      kind === 'accepted-zero'
        ? '0'
        : kind === 'accepted-positive'
          ? '10000'
          : null,
    );
    expect(data.landedTotalMinor).toBe(
      kind === 'accepted-positive' ? '210000' : null,
    );
    expect(data.total_minor).toBe('210000');
    expect(data.paymentSummary.remainingMinor).toBe('130000');
    expect(data.consignments[0].freightView.state).toBe(states[kind]);
    if (kind === 'unknown' || kind === 'estimated' || kind === 'cancelled')
      expect(data.consignments[0].total_minor).toBeNull();
  },
);

it('returns non-secret PIN timing only in the selected Buyer scope and prevents caching', async () => {
  const buyerRead = await fetch(`${base}/orders/${id}?businessId=${buyer}`);
  expect(buyerRead.headers.get('cache-control')).toBe('no-store');
  const buyerData = (await buyerRead.json()).data;
  expect(buyerData.consignments[0].delivery_code_state).toMatchObject({
    codeState: 'ACTIVE',
    consignmentId: 'a',
    reissueAt: '2026-12-14T00:01:00Z',
  });
  expect(buyerData.consignments[0].delivery_code_state).not.toHaveProperty(
    'code',
  );
  expect(buyerData.consignments[0].delivery_code_state).not.toHaveProperty(
    'code_hash',
  );
  const sellerRead = await fetch(`${base}/orders/${id}?businessId=${seller}`);
  expect(
    (await sellerRead.json()).data.consignments[0].delivery_code_state,
  ).toBeNull();
  const reads = mocks.query.mock.calls.filter(([sql]) =>
    sql.includes('as delivery_code_state'),
  );
  expect(reads).toHaveLength(2);
  expect(reads[0]![0]).not.toContain('code_hash');
  expect(reads[1]![0]).toContain('null::jsonb');
});
