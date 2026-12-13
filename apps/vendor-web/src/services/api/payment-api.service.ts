import { readAppValue, removeAppValue } from '@/lib/compatible-storage';
import {
  vtFetch,
  generateIdempotencyKey,
  getActiveBusinessId,
  isValidUuid,
} from '@/lib/api-client';
import {
  OrderPaymentRecord,
  SubscriptionPaymentRecord,
  PaymentMethodType,
} from '@/types/payment';
import { APP_CONFIG } from '@/lib/constants';
import { vendorPublicEnv } from '@/env/client';
import { SimulatePaymentParams } from '@/types/service-contracts';
import { CONNECTED_DEMO_PLAN } from './subscription-api.service';
import type { VendorDemoOrderPayment } from '@vt/api-contract';
import { minorToRupees } from '@/lib/money-adapter';
import { finishConfirmedCheckoutOrder } from './checkout-attempts';

type SubscriptionTransaction = {
  id: string;
  method: string;
  amount_minor: number | string;
  status: string;
  created_at: string;
};

const advanceAttemptKeys = new Map<string, string>();

function advanceAttemptStorageKey(
  orderId: string,
  method: PaymentMethodType,
): string {
  return `prayaan_demo_advance_attempt:${getActiveBusinessId()}:${orderId}:${method}`;
}

function getAdvanceAttemptKey(storageKey: string): string {
  let stored: string | null = null;
  let storageAvailable = typeof window !== 'undefined';
  try {
    if (storageAvailable) stored = readAppValue(storageKey);
  } catch {
    storageAvailable = false;
  }
  const key =
    stored ||
    advanceAttemptKeys.get(storageKey) ||
    generateIdempotencyKey('pay');
  if (storageAvailable) {
    try {
      localStorage.setItem(storageKey, key);
      advanceAttemptKeys.delete(storageKey);
    } catch {
      advanceAttemptKeys.set(storageKey, key);
    }
  } else {
    advanceAttemptKeys.set(storageKey, key);
  }
  return key;
}

function clearAdvanceAttemptKey(storageKey: string): void {
  advanceAttemptKeys.delete(storageKey);
  try {
    if (typeof window !== 'undefined') removeAppValue(storageKey);
  } catch {
    // No persisted attempt was available to clear.
  }
}

function resolveBusinessId(explicitId?: string): string {
  return explicitId || getActiveBusinessId();
}

function confirmedOrderPayment(
  data: VendorDemoOrderPayment,
  orderId: string,
  method: PaymentMethodType,
  purpose: 'order_advance' | 'order_balance',
): OrderPaymentRecord {
  if (
    data.status !== 'SUCCEEDED_DEMO' ||
    data.method !== `${method.toUpperCase()}_SIMULATED` ||
    data.purpose !== (purpose === 'order_advance' ? 'ADVANCE' : 'BALANCE') ||
    !data.id ||
    !data.transaction_reference ||
    !/^\d+$/.test(String(data.amount_minor))
  ) {
    throw new Error('The demo payment was not confirmed by the API.');
  }
  return {
    id: data.id,
    orderId,
    purpose,
    amount: minorToRupees(data.amount_minor),
    amountMinor: String(data.amount_minor),
    currency: 'INR',
    method,
    status: 'simulated_success',
    disclaimer: APP_CONFIG.simulatedPaymentDisclaimer,
    transactionReference: data.transaction_reference,
    paidAt: data.created_at,
    notes: 'Simulated payment confirmed by the API',
  };
}

export const paymentApiService = {
  async simulateOrderAdvancePayment(
    params: SimulatePaymentParams,
  ): Promise<OrderPaymentRecord> {
    if (params.simulateFailure)
      throw new Error('Only successful demo payments can be submitted.');
    const methodMap: Record<string, string> = {
      upi: 'UPI_SIMULATED',
      neft: 'NEFT_SIMULATED',
      rtgs: 'RTGS_SIMULATED',
    };

    const backendMethod = Object.hasOwn(methodMap, params.method)
      ? methodMap[params.method]
      : undefined;
    if (!backendMethod) throw new Error('Choose UPI, NEFT or RTGS explicitly.');
    const targetFleetId = vendorPublicEnv.NEXT_PUBLIC_DEFAULT_FLEET_BUSINESS_ID;

    const paymentPayload: Record<string, any> = {
      purpose: 'ADVANCE',
      method: backendMethod,
    };
    if (params.checkoutConsent)
      Object.assign(paymentPayload, params.checkoutConsent);
    if (
      !params.checkoutConsent &&
      targetFleetId &&
      targetFleetId.trim() !== ''
    ) {
      paymentPayload.fleetBusinessId = targetFleetId.trim();
    }

    const storageKey =
      advanceAttemptStorageKey(params.orderId, params.method) +
      (params.checkoutConsent
        ? `:${JSON.stringify(params.checkoutConsent)}`
        : '');
    const idempotencyKey = getAdvanceAttemptKey(storageKey);
    try {
      const res = await vtFetch<VendorDemoOrderPayment>(
        `/api/v1/orders/${params.orderId}/payments/demo`,
        {
          method: 'POST',
          idempotencyKey,
          body: JSON.stringify(paymentPayload),
        },
      );
      const payment = confirmedOrderPayment(
        res.data,
        params.orderId,
        params.method,
        'order_advance',
      );
      clearAdvanceAttemptKey(storageKey);
      finishConfirmedCheckoutOrder(params.orderId);
      return payment;
    } catch (originalError) {
      // A response can be lost after the API committed. Read the authorized order
      // before reporting failure; a status alone is never proof of payment.
      try {
        const readback = await vtFetch<{
          advancePaymentRecord?: VendorDemoOrderPayment | null;
        }>(`/api/v1/orders/${params.orderId}`);
        const record = readback.data?.advancePaymentRecord;
        if (record?.purpose === 'ADVANCE' && record.method === backendMethod) {
          const payment = confirmedOrderPayment(
            record,
            params.orderId,
            params.method,
            'order_advance',
          );
          clearAdvanceAttemptKey(storageKey);
          finishConfirmedCheckoutOrder(params.orderId);
          return payment;
        }
      } catch {
        // Keep the exact attempt key for a later retry or readback after reload.
      }
      throw originalError;
    }
  },

  async simulateOrderBalancePayment(
    params: SimulatePaymentParams,
  ): Promise<OrderPaymentRecord> {
    const methodMap: Record<string, string> = {
      upi: 'UPI_SIMULATED',
      neft: 'NEFT_SIMULATED',
      rtgs: 'RTGS_SIMULATED',
    };

    const backendMethod = methodMap[params.method] || 'UPI_SIMULATED';

    const res = await vtFetch<VendorDemoOrderPayment>(
      `/api/v1/orders/${params.orderId}/payments/demo`,
      {
        method: 'POST',
        idempotencyKey: generateIdempotencyKey('pay_bal'),
        body: JSON.stringify({
          purpose: 'BALANCE',
          method: backendMethod,
        }),
      },
    );

    const payment = confirmedOrderPayment(
      res.data,
      params.orderId,
      params.method,
      'order_balance',
    );
    return payment;
  },

  async simulateSubscriptionPayment(
    planId: string,
    method: PaymentMethodType = 'upi',
    vendorId?: string,
    scenario: 'success' | 'failure' | 'pending' | 'cancel' = 'success',
  ): Promise<SubscriptionPaymentRecord> {
    const bizId = resolveBusinessId(vendorId);
    if (!isValidUuid(bizId))
      throw new Error('Select a business before checkout.');
    if (planId !== CONNECTED_DEMO_PLAN.id)
      throw new Error('This plan is unavailable.');
    if (scenario !== 'success')
      throw new Error(
        'Only successful demo checkout is supported in connected mode.',
      );
    const methodMap: Record<string, string> = {
      upi: 'UPI_SIMULATED',
      neft: 'NEFT_SIMULATED',
      rtgs: 'RTGS_SIMULATED',
    };

    const res = await vtFetch<{ payment: SubscriptionTransaction }>(
      '/api/v1/subscriptions/demo',
      {
        method: 'POST',
        idempotencyKey: generateIdempotencyKey('sub'),
        body: JSON.stringify({
          businessId: bizId,
          method: methodMap[method] || 'UPI_SIMULATED',
        }),
      },
    );

    const payment = res.data?.payment;
    if (
      payment?.status !== 'SUCCEEDED_DEMO' ||
      !payment.id ||
      !/^\d+$/.test(String(payment.amount_minor))
    ) {
      throw new Error(
        'The demo subscription payment was not confirmed by the API.',
      );
    }
    return {
      id: payment.id,
      vendorId: bizId,
      planId,
      purpose: 'subscription',
      amount: minorToRupees(payment.amount_minor),
      currency: 'INR',
      method,
      status: 'simulated_success',
      disclaimer: APP_CONFIG.simulatedPaymentDisclaimer,
      transactionReference: payment.id,
      paidAt: payment.created_at,
      billingPeriodDays: 30,
    };
  },

  async getSubscriptionPayments(
    vendorId?: string,
  ): Promise<SubscriptionPaymentRecord[]> {
    const bizId = resolveBusinessId(vendorId);
    if (!isValidUuid(bizId))
      throw new Error('Select a business to view payment history.');
    const response = await vtFetch<SubscriptionTransaction[]>(
      '/api/v1/subscriptions/transactions',
      {
        params: { businessId: bizId },
      },
    );
    return response.data.map((payment) => ({
      id: payment.id,
      vendorId: bizId,
      planId: CONNECTED_DEMO_PLAN.id,
      purpose: 'subscription' as const,
      amount: minorToRupees(payment.amount_minor),
      currency: 'INR' as const,
      method:
        payment.method === 'NEFT_SIMULATED'
          ? ('neft' as const)
          : payment.method === 'RTGS_SIMULATED'
            ? ('rtgs' as const)
            : ('upi' as const),
      status:
        payment.status === 'SUCCEEDED_DEMO'
          ? ('simulated_success' as const)
          : ('simulated_failed' as const),
      disclaimer: APP_CONFIG.simulatedPaymentDisclaimer,
      transactionReference: payment.id,
      paidAt: payment.created_at,
      billingPeriodDays: 30,
    }));
  },
};
