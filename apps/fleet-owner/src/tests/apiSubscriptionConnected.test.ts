import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { httpClient } from '@/api/client/httpClient';
import { ApiError } from '@/api/client/apiError';
import { ApiSubscriptionRepository } from '@/api/repositories/apiSubscription.repository';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';

const businessId = '550e8400-e29b-41d4-a716-446655440000';
const subscriptionId = '550e8400-e29b-41d4-a716-446655440001';
const transactionId = '550e8400-e29b-41d4-a716-446655440002';

describe('connected fleet subscription', () => {
  beforeEach(() => {
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
      businessId,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the confirmed API demo receipt without writing a local transaction', async () => {
    const post = vi.spyOn(httpClient, 'post').mockResolvedValue({
      subscription: {
        id: subscriptionId,
        business_id: businessId,
        status: 'ACTIVE_DEMO',
        plan_id: 'BUSINESS_MONTHLY_DEMO',
        ends_at: '2027-01-01T00:00:00Z',
      },
      payment: {
        id: transactionId,
        subscription_id: subscriptionId,
        method: 'UPI_SIMULATED',
        amount_minor: 89900,
        status: 'SUCCEEDED_DEMO',
        created_at: '2026-12-04T06:00:00.000Z',
      },
    });
    const result =
      await new ApiSubscriptionRepository().processSimulatedPayment({
        method: 'UPI',
      });
    expect(result.transaction.id).toBe(transactionId);
    expect(result.subscription.id).toBe(subscriptionId);
    expect(result.transaction.status).toBe('CONFIRMED');
    expect(post.mock.calls[0][0]).toBe('/api/v1/subscriptions/demo');
    expect(post.mock.calls[0][1]).toEqual({
      businessId,
      method: 'UPI_SIMULATED',
    });
  });

  it('propagates payment and subscription read failures without local success', async () => {
    const repository = new ApiSubscriptionRepository();
    vi.spyOn(httpClient, 'post').mockRejectedValue(
      new Error('API unavailable'),
    );
    await expect(
      repository.processSimulatedPayment({ method: 'UPI' }),
    ).rejects.toThrow('API unavailable');

    vi.spyOn(httpClient, 'get').mockRejectedValue(
      new Error('subscription read failed'),
    );
    await expect(repository.getCurrentSubscription()).rejects.toThrow(
      'subscription read failed',
    );
    await expect(repository.getPaymentHistory()).rejects.toThrow(
      'subscription read failed',
    );
  });

  it('rejects incomplete receipts and local-only payment paths', async () => {
    const repository = new ApiSubscriptionRepository();
    vi.spyOn(httpClient, 'post').mockResolvedValue({
      subscription: { id: subscriptionId },
      payment: { id: transactionId, status: 'PENDING' },
    });
    await expect(
      repository.processSimulatedPayment({ method: 'UPI' }),
    ).rejects.toThrow('Invalid demo subscription receipt');
    await expect(
      repository.processSimulatedPayment({
        method: 'UPI',
        forceStatus: 'FAILED',
      }),
    ).rejects.toThrow('only in local demo mode');
    await expect(
      repository.createPendingTransaction({ method: 'UPI' }),
    ).rejects.toThrow('unavailable in connected mode');
  });

  it('does not turn an already-active conflict into a fabricated receipt', async () => {
    const repository = new ApiSubscriptionRepository();
    vi.spyOn(httpClient, 'post').mockRejectedValue(
      new ApiError({
        status: 409,
        code: 'BUSINESS_CONFLICT',
        message: 'Demo subscription is already active',
      }),
    );
    await expect(
      repository.processSimulatedPayment({ method: 'UPI' }),
    ).rejects.toMatchObject({ status: 409 });
  });
});
