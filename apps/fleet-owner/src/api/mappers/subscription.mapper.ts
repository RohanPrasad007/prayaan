import {
  Subscription,
  SimulatedTransaction,
  OWNER_MONTHLY_PLAN,
  OWNER_ANNUAL_PLAN,
  PaymentMethod,
  formatINR,
} from '@/models';
import { StatusReconciler } from './statusReconciler';

export function mapSubscriptionFromDb(row: any): Subscription {
  const planId = row.plan_id || row.planId || 'owner_plan_monthly';
  const plan =
    planId === 'owner_plan_annual' ? OWNER_ANNUAL_PLAN : OWNER_MONTHLY_PLAN;
  const endsAt = row.ends_at || row.valid_until || row.endsAt || '';
  const endsDate = new Date(endsAt);
  const validUntilDisplay = !isNaN(endsDate.getTime())
    ? endsDate.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'Date unavailable';

  const rawStatus =
    row.hasActiveSubscription === true
      ? 'ACTIVE'
      : row.hasActiveSubscription === false
        ? 'LOCKED'
        : row.status;

  return {
    id: row.id || (row.hasActiveSubscription ? 'sub-active' : 'sub-locked'),
    businessId: row.business_id || row.businessId || '',
    driverId: row.driver_id || row.driverId,
    driverName: row.driver_name || row.driverName,
    planId,
    status: StatusReconciler.reconcileSubscriptionStatus(rawStatus),
    startsAt: row.starts_at || row.startsAt || new Date().toISOString(),
    endsAt,
    validUntilDisplay:
      row.valid_until_display || row.validUntilDisplay || validUntilDisplay,
    isDemo: row.is_demo !== undefined ? Boolean(row.is_demo) : true,
    autoRenewal: Boolean(row.auto_renewal ?? row.autoRenewal),
    plan,
    lastPaymentTransactionId:
      row.last_payment_transaction_id || row.lastPaymentTransactionId,
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
    updatedAt: row.updated_at || row.updatedAt,
  };
}

export function mapSubscriptionToDb(sub: Partial<Subscription>): any {
  return {
    id: sub.id,
    business_id: sub.businessId,
    driver_id: sub.driverId,
    driver_name: sub.driverName,
    plan_id: sub.planId,
    status: sub.status,
    starts_at: sub.startsAt,
    ends_at: sub.endsAt,
    auto_renewal: sub.autoRenewal,
    is_demo: sub.isDemo,
    last_payment_transaction_id: sub.lastPaymentTransactionId,
  };
}

export function mapTransactionFromDb(row: any): SimulatedTransaction {
  if (
    !row ||
    typeof row !== 'object' ||
    typeof row.id !== 'string' ||
    !row.id.trim()
  ) {
    throw new Error('Invalid subscription transaction ID.');
  }
  const subscriptionId = row.subscription_id ?? row.subscriptionId;
  if (typeof subscriptionId !== 'string' || !subscriptionId.trim()) {
    throw new Error('Invalid subscription transaction subscription ID.');
  }
  const amountMinor = Number(row.amount_minor ?? row.amountMinor);
  if (
    !Number.isSafeInteger(amountMinor) ||
    amountMinor < 0 ||
    (row.amount_minor == null && row.amountMinor == null)
  ) {
    throw new Error('Invalid subscription transaction amount.');
  }
  const createdAt = row.created_at ?? row.createdAt;
  if (
    typeof createdAt !== 'string' ||
    !Number.isFinite(new Date(createdAt).getTime())
  ) {
    throw new Error('Invalid subscription transaction date.');
  }
  const dateObj = new Date(createdAt);
  const dateDisplay = dateObj.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const methodMapped =
    row.method === 'UPI_SIMULATED'
      ? 'UPI'
      : row.method === 'NEFT_SIMULATED'
        ? 'CARD'
        : row.method === 'RTGS_SIMULATED'
          ? 'NET_BANKING'
          : (row.method ?? row.payment_method);
  if (!['UPI', 'CARD', 'NET_BANKING'].includes(methodMapped)) {
    throw new Error('Invalid subscription transaction method.');
  }

  const statusMapped =
    row.status === 'SUCCEEDED_DEMO' || row.status === 'SUCCEEDED'
      ? 'CONFIRMED'
      : row.status;
  if (!['CONFIRMED', 'PENDING', 'FAILED', 'CANCELLED'].includes(statusMapped)) {
    throw new Error('Invalid subscription transaction status.');
  }

  return {
    id: row.id,
    publicRef:
      row.public_ref ||
      row.publicRef ||
      `SW-PAY-${String(row.id || '').slice(-4)}`,
    subscriptionId,
    driverId: row.driver_id || row.driverId,
    driverName: row.driver_name || row.driverName,
    method: methodMapped as PaymentMethod,
    amountMinor,
    currency: 'INR',
    formattedAmount:
      row.formatted_amount || row.formattedAmount || formatINR(amountMinor),
    status: statusMapped as SimulatedTransaction['status'],
    notes: row.notes,
    isDemo: true,
    createdAt,
    dateDisplay,
  };
}

export function mapTransactionToDb(tx: Partial<SimulatedTransaction>): any {
  return {
    id: tx.id,
    public_ref: tx.publicRef,
    subscription_id: tx.subscriptionId,
    driver_id: tx.driverId,
    driver_name: tx.driverName,
    payment_method: tx.method,
    amount_minor: tx.amountMinor,
    currency: tx.currency,
    status: tx.status,
    notes: tx.notes,
    is_demo: true,
  };
}
