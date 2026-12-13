import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { ApiError } from '@/lib/api-client';
import {
  subscriptionApiService,
  CONNECTED_DEMO_PLAN,
} from './subscription-api.service';
import { paymentApiService } from './payment-api.service';

const businessId = '550e8400-e29b-41d4-a716-446655440001';
const paymentId = '550e8400-e29b-41d4-a716-446655440002';
const unavailable = () =>
  HttpResponse.json(
    {
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Subscription unavailable',
      },
    },
    { status: 503 },
  );
const server = setupServer(
  http.get('*/api/v1/subscriptions/current', unavailable),
  http.get('*/api/v1/subscriptions/transactions', unavailable),
  http.post('*/api/v1/subscriptions/demo', unavailable),
);
beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

it('uses the backend demo plan and propagates connected failures', async () => {
  expect(await subscriptionApiService.getPlans()).toEqual([
    CONNECTED_DEMO_PLAN,
  ]);
  const expected = {
    status: 503,
    code: 'DATABASE_UNAVAILABLE',
  } satisfies Partial<ApiError>;
  await expect(
    subscriptionApiService.getCurrentSubscription(businessId),
  ).rejects.toMatchObject(expected);
  await expect(
    paymentApiService.getSubscriptionPayments(businessId),
  ).rejects.toMatchObject(expected);
  await expect(
    paymentApiService.simulateSubscriptionPayment(
      CONNECTED_DEMO_PLAN.id,
      'upi',
      businessId,
    ),
  ).rejects.toMatchObject(expected);
});

it('maps confirmed subscription and transaction data without a fabricated receipt', async () => {
  server.use(
    http.get('*/api/v1/subscriptions/current', () =>
      HttpResponse.json({
        data: {
          hasActiveSubscription: true,
          planId: CONNECTED_DEMO_PLAN.id,
          startsAt: '2026-12-01T00:00:00Z',
          endsAt: '2026-12-31T00:00:00Z',
          status: 'ACTIVE_DEMO',
        },
      }),
    ),
    http.get('*/api/v1/subscriptions/transactions', () =>
      HttpResponse.json({
        data: [
          {
            id: paymentId,
            method: 'NEFT_SIMULATED',
            amount_minor: '89900',
            status: 'SUCCEEDED_DEMO',
            created_at: '2026-12-01T00:00:00Z',
          },
        ],
      }),
    ),
    http.post('*/api/v1/subscriptions/demo', () =>
      HttpResponse.json(
        {
          data: {
            payment: {
              id: paymentId,
              method: 'UPI_SIMULATED',
              amount_minor: '89900',
              status: 'SUCCEEDED_DEMO',
              created_at: '2026-12-01T00:00:00Z',
            },
          },
        },
        { status: 201 },
      ),
    ),
  );
  expect(
    await subscriptionApiService.getCurrentSubscription(businessId),
  ).toMatchObject({
    planId: CONNECTED_DEMO_PLAN.id,
    entitlementActive: true,
    status: 'active',
  });
  expect(
    await paymentApiService.getSubscriptionPayments(businessId),
  ).toMatchObject([
    {
      id: paymentId,
      amount: 899,
      method: 'neft',
      status: 'simulated_success',
    },
  ]);
  expect(
    await paymentApiService.simulateSubscriptionPayment(
      CONNECTED_DEMO_PLAN.id,
      'upi',
      businessId,
    ),
  ).toMatchObject({
    id: paymentId,
    amount: 899,
    status: 'simulated_success',
    transactionReference: paymentId,
  });
});

it('rejects unsupported connected checkout scenarios before posting', async () => {
  await expect(
    paymentApiService.simulateSubscriptionPayment(
      CONNECTED_DEMO_PLAN.id,
      'upi',
      businessId,
      'failure',
    ),
  ).rejects.toThrow('Only successful demo checkout');
});

it('rejects an unconfirmed transaction returned in a successful HTTP response', async () => {
  server.use(
    http.post('*/api/v1/subscriptions/demo', () =>
      HttpResponse.json({
        data: {
          payment: { id: paymentId, status: 'PENDING', amount_minor: '89900' },
        },
      }),
    ),
  );
  await expect(
    paymentApiService.simulateSubscriptionPayment(
      CONNECTED_DEMO_PLAN.id,
      'upi',
      businessId,
    ),
  ).rejects.toThrow(
    'The demo subscription payment was not confirmed by the API.',
  );
});
