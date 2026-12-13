import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { ApiError } from '@/lib/api-client';
import { paymentApiService } from './payment-api.service';
import { checkoutAttemptKey, rememberCheckoutOrder } from './checkout-attempts';

const orderId = '550e8400-e29b-41d4-a716-446655440001';
const paymentId = '550e8400-e29b-41d4-a716-446655440002';
const server = setupServer(
  http.post('*/api/v1/orders/:orderId/payments/demo', () =>
    HttpResponse.json(
      {
        error: {
          code: 'DELIVERY_REQUIRED',
          message: 'Delivery confirmation required',
        },
      },
      { status: 409 },
    ),
  ),
  http.get('*/api/v1/orders/:orderId', () =>
    HttpResponse.json({ data: { advancePaymentRecord: null } }),
  ),
);
beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
});
afterAll(() => server.close());

it('submits exact upfront consent without legacy Fleet targeting and retains the same body/key after an unknown outcome', async () => {
  const booking = {
    buyerBusinessId: 'order-page-buyer',
    items: [{ lotId: 'order-page-lot', quantity: 1 }],
  };
  const bookingKey = await checkoutAttemptKey(booking);
  await rememberCheckoutOrder(booking, orderId);
  const keys: Array<string | null> = [],
    bodies: unknown[] = [];
  const checkoutConsent = {
    expectedOrderVersion: 4,
    expectedTotalMinor: '125000',
    freightEstimateIds: ['550e8400-e29b-41d4-a716-446655440010'],
  };
  server.use(
    http.post('*/api/v1/orders/:orderId/payments/demo', async ({ request }) => {
      keys.push(request.headers.get('idempotency-key'));
      bodies.push(await request.json());
      return keys.length === 1
        ? HttpResponse.error()
        : HttpResponse.json(
            {
              data: {
                id: paymentId,
                purpose: 'ADVANCE',
                method: 'NEFT_SIMULATED',
                status: 'SUCCEEDED_DEMO',
                amount_minor: '25000',
                transaction_reference: 'DEMO-UPFRONT',
                created_at: '2026-12-11T00:00:00Z',
              },
            },
            { status: 201 },
          );
    }),
  );
  await expect(
    paymentApiService.simulateOrderAdvancePayment({
      orderId,
      method: 'neft',
      checkoutConsent,
    }),
  ).rejects.toThrow();
  expect(
    await paymentApiService.simulateOrderAdvancePayment({
      orderId,
      method: 'neft',
      checkoutConsent,
    }),
  ).toMatchObject({ amount: 250, status: 'simulated_success' });
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
  expect(await checkoutAttemptKey(booking)).not.toBe(bookingKey);
  expect(bodies).toEqual([
    { purpose: 'ADVANCE', method: 'NEFT_SIMULATED', ...checkoutConsent },
    { purpose: 'ADVANCE', method: 'NEFT_SIMULATED', ...checkoutConsent },
  ]);
});

it('uses a new request fingerprint when the user explicitly reapproves a changed total after a definite version rejection', async () => {
  const keys: Array<string | null> = [];
  server.use(
    http.post('*/api/v1/orders/:orderId/payments/demo', ({ request }) => {
      keys.push(request.headers.get('idempotency-key'));
      return keys.length === 1
        ? HttpResponse.json(
            {
              error: {
                code: 'STALE_ORDER_VERSION',
                message: 'Reload current order',
              },
            },
            { status: 409 },
          )
        : HttpResponse.json(
            {
              data: {
                id: paymentId,
                purpose: 'ADVANCE',
                method: 'NEFT_SIMULATED',
                status: 'SUCCEEDED_DEMO',
                amount_minor: '26000',
                transaction_reference: 'DEMO-REAPPROVED',
                created_at: '2026-12-11T00:00:00Z',
              },
            },
            { status: 201 },
          );
    }),
  );
  const base = { orderId, method: 'neft' as const };
  await expect(
    paymentApiService.simulateOrderAdvancePayment({
      ...base,
      checkoutConsent: {
        expectedOrderVersion: 4,
        expectedTotalMinor: '125000',
        freightEstimateIds: ['quote-a'],
      },
    }),
  ).rejects.toMatchObject({ status: 409 });
  await paymentApiService.simulateOrderAdvancePayment({
    ...base,
    checkoutConsent: {
      expectedOrderVersion: 5,
      expectedTotalMinor: '130000',
      freightEstimateIds: ['quote-b'],
    },
  });
  expect(keys[1]).not.toBe(keys[0]);
});

it('never records a connected advance or balance as paid when the API rejects it', async () => {
  const expected = {
    status: 409,
    code: 'DELIVERY_REQUIRED',
  } satisfies Partial<ApiError>;
  await expect(
    paymentApiService.simulateOrderAdvancePayment({ orderId, method: 'upi' }),
  ).rejects.toMatchObject(expected);
  await expect(
    paymentApiService.simulateOrderBalancePayment({ orderId, method: 'upi' }),
  ).rejects.toMatchObject(expected);
  expect(localStorage.getItem(`vt_order_escrow_paid_${orderId}`)).toBeNull();
  expect(localStorage.getItem(`vt_order_balance_paid_${orderId}`)).toBeNull();
});

it('uses the API receipt amount and reference after a confirmed payment', async () => {
  server.use(
    http.post('*/api/v1/orders/:orderId/payments/demo', () =>
      HttpResponse.json(
        {
          data: {
            id: paymentId,
            purpose: 'ADVANCE',
            method: 'UPI_SIMULATED',
            status: 'SUCCEEDED_DEMO',
            amount_minor: '12345',
            transaction_reference: 'DEMO-PAY-123',
            demo: true,
            created_at: '2026-12-02T00:00:00Z',
            transportRequests: [],
            dispatchStatus: 'READY',
            notice: 'DEMO — NO REAL MONEY MOVED',
          },
        },
        { status: 201 },
      ),
    ),
  );
  const payment = await paymentApiService.simulateOrderAdvancePayment({
    orderId,
    method: 'upi',
  });
  expect(payment).toMatchObject({
    id: paymentId,
    amount: 123.45,
    transactionReference: 'DEMO-PAY-123',
    status: 'simulated_success',
  });
  expect(localStorage.getItem(`vt_order_escrow_paid_${orderId}`)).toBeNull();
});

it('recovers one committed advance when the first response is lost', async () => {
  let posts = 0;
  const receipt = {
    id: paymentId,
    purpose: 'ADVANCE',
    method: 'UPI_SIMULATED',
    status: 'SUCCEEDED_DEMO',
    amount_minor: '12345',
    transaction_reference: 'DEMO-PAY-LOST',
    demo: true,
    created_at: '2026-12-06T00:00:00Z',
  };
  server.use(
    http.post('*/api/v1/orders/:orderId/payments/demo', () => {
      posts++;
      return HttpResponse.error();
    }),
    http.get('*/api/v1/orders/:orderId', () =>
      HttpResponse.json({
        data: { advancePaymentRecord: receipt },
      }),
    ),
  );
  const payment = await paymentApiService.simulateOrderAdvancePayment({
    orderId,
    method: 'upi',
  });
  expect(payment).toMatchObject({
    id: paymentId,
    amount: 123.45,
    transactionReference: 'DEMO-PAY-LOST',
    status: 'simulated_success',
  });
  expect(posts).toBe(1);
  expect(
    Object.keys(localStorage).filter((key) =>
      key.startsWith('prayaan_demo_advance_attempt:'),
    ),
  ).toHaveLength(0);
});

it('replays the same attempt key after an unresolved failure and a later retry', async () => {
  const keys: string[] = [];
  let posts = 0;
  server.use(
    http.post('*/api/v1/orders/:orderId/payments/demo', ({ request }) => {
      keys.push(request.headers.get('Idempotency-Key') || '');
      posts++;
      return posts === 1
        ? HttpResponse.error()
        : HttpResponse.json(
            {
              data: {
                id: paymentId,
                purpose: 'ADVANCE',
                method: 'UPI_SIMULATED',
                status: 'SUCCEEDED_DEMO',
                amount_minor: '12345',
                transaction_reference: 'DEMO-PAY-RETRY',
                demo: true,
                created_at: '2026-12-06T00:00:00Z',
              },
            },
            { status: 201 },
          );
    }),
    http.get('*/api/v1/orders/:orderId', () =>
      HttpResponse.json({
        data: { advancePaymentRecord: null },
      }),
    ),
  );
  await expect(
    paymentApiService.simulateOrderAdvancePayment({ orderId, method: 'upi' }),
  ).rejects.toThrow();
  expect(
    await paymentApiService.simulateOrderAdvancePayment({
      orderId,
      method: 'upi',
    }),
  ).toMatchObject({ transactionReference: 'DEMO-PAY-RETRY' });
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
});

it('rejects an unconfirmed API record without setting paid state', async () => {
  server.use(
    http.post('*/api/v1/orders/:orderId/payments/demo', () =>
      HttpResponse.json(
        {
          data: {
            id: paymentId,
            status: 'CREATED_DEMO',
            amount_minor: '12345',
            transaction_reference: 'DEMO-PAY-123',
            created_at: '2026-12-02T00:00:00Z',
          },
        },
        { status: 201 },
      ),
    ),
  );
  await expect(
    paymentApiService.simulateOrderBalancePayment({ orderId, method: 'upi' }),
  ).rejects.toThrow('not confirmed');
  expect(localStorage.getItem(`vt_order_balance_paid_${orderId}`)).toBeNull();
});

it('rejects an absent or unsupported advance method before sending any request', async () => {
  for (const method of ['', 'cash', 'toString', undefined]) {
    await expect(
      paymentApiService.simulateOrderAdvancePayment({
        orderId,
        method: method as never,
      }),
    ).rejects.toThrow(/Choose UPI, NEFT or RTGS/);
  }
});
it.each([
  ['RTGS_SIMULATED', 'ADVANCE'],
  ['UPI_SIMULATED', 'BALANCE'],
])(
  'does not confirm a receipt with mismatched method or purpose (%s, %s)',
  async (method, purpose) => {
    server.use(
      http.post('*/api/v1/orders/:orderId/payments/demo', () =>
        HttpResponse.json({
          data: {
            id: paymentId,
            purpose,
            method,
            status: 'SUCCEEDED_DEMO',
            amount_minor: '25000',
            transaction_reference: 'DEMO-WRONG',
            created_at: '2026-12-12T00:00:00Z',
          },
        }),
      ),
    );
    await expect(
      paymentApiService.simulateOrderAdvancePayment({ orderId, method: 'upi' }),
    ).rejects.toThrow(/not confirmed by the API/);
  },
);
