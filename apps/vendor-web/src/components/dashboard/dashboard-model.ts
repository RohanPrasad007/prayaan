import type { AggregateOrder, SupplierConsignment } from '@/types/order';
import type { NegotiationThread } from '@/types/negotiation';
import { paymentSummarySchema } from '@/features/orders/payment-summary';

export type CargoStage =
  'awaiting' | 'moving' | 'receipt' | 'complete' | 'cancelled' | 'unknown';
/** Trip progress is not proof that every pooled consignment has been picked up. */
export function cargoStage(cargo: SupplierConsignment): CargoStage {
  const raw = String(
    cargo.sellerDispatch?.status ?? cargo.backendStatus ?? '',
  ).toUpperCase();
  if (raw === 'IN_TRANSIT') return 'moving';
  if (raw === 'DELIVERY_PENDING_CONFIRMATION') return 'receipt';
  if (raw === 'DELIVERED') return 'complete';
  if (raw === 'CANCELLED') return 'cancelled';
  if (['PENDING', 'ASSIGNED', 'READY', 'READY_FOR_DISPATCH'].includes(raw))
    return 'awaiting';
  return 'unknown';
}
export const stageLabels: Record<CargoStage, string> = {
  awaiting: 'Awaiting pickup',
  moving: 'In transit',
  receipt: 'Delivery handover pending',
  complete: 'Delivered',
  cancelled: 'Cancelled',
  unknown: 'Open order for current stage',
};
export function recent<T>(
  values: readonly T[],
  date: (value: T) => string,
  id: (value: T) => string,
): T[] {
  const time = (value: T) => {
    const parsed = Date.parse(date(value));
    return Number.isFinite(parsed) ? parsed : 0;
  };
  return [...values].sort(
    (left, right) =>
      time(right) - time(left) || id(left).localeCompare(id(right)),
  );
}
export function scopedOrders(
  orders: readonly AggregateOrder[],
  businessId: string,
  mode: 'BUYER' | 'SELLER',
) {
  return recent(
    orders.filter((order) =>
      mode === 'BUYER'
        ? order.buyerId === businessId
        : order.consignments.some((cargo) => cargo.supplierId === businessId),
    ),
    (order) => order.updatedAt || order.createdAt,
    (order) => order.orderId,
  );
}
export function scopedCargo(
  order: AggregateOrder,
  businessId: string,
  mode: 'BUYER' | 'SELLER',
) {
  return order.consignments.filter(
    (cargo) => mode === 'BUYER' || cargo.supplierId === businessId,
  );
}
export function activeThreads(
  threads: readonly NegotiationThread[],
  businessId: string,
  mode: 'BUYER' | 'SELLER',
  now = Date.now(),
) {
  return recent(
    threads.filter(
      (thread) =>
        (mode === 'BUYER'
          ? thread.buyerId === businessId
          : thread.sellerId === businessId) &&
        ['open', 'countered'].includes(thread.status) &&
        (!thread.validUntil ||
          !Number.isFinite(Date.parse(thread.validUntil)) ||
          Date.parse(thread.validUntil) > now),
    ),
    (thread) => thread.updatedAt || thread.createdAt,
    (thread) => thread.id,
  );
}
export type DashboardAction = {
  id: string;
  title: string;
  detail: string;
  href: string;
  label: string;
  priority: number;
};
export function orderActions(
  order: AggregateOrder,
  businessId: string,
  mode: 'BUYER' | 'SELLER',
): DashboardAction[] {
  if (['cancelled', 'delivered'].includes(order.status)) return [];
  const actions: DashboardAction[] = [];
  const base = `/orders/${encodeURIComponent(order.orderId)}`;
  for (const cargo of scopedCargo(order, businessId, mode)) {
    const stage = cargoStage(cargo);
    const detail = `${order.orderReference} · ${mode === 'BUYER' ? cargo.supplierName : order.buyerBusinessName} · ${cargo.originLocation || 'Origin unavailable'} → ${cargo.destinationLocation || 'Destination unavailable'}`;
    if (mode === 'SELLER' && stage === 'awaiting') {
      const ready = cargo.isCargoReady === true;
      actions.push({
        id: cargo.consignmentId,
        title: ready
          ? 'Manage seller pickup'
          : cargo.packingVersion && cargo.isCargoReady === false
            ? 'Confirm cargo readiness'
            : 'Review packing and pickup',
        detail,
        href: `${base}#pickup-${encodeURIComponent(cargo.consignmentId)}`,
        label: ready ? 'Manage pickup' : 'Prepare pickup',
        priority: ready ? 2 : 1,
      });
    }
    if (mode === 'BUYER' && stage === 'receipt')
      actions.push({
        id: cargo.consignmentId,
        title: 'Review this delivery handover',
        detail,
        href: `${base}#consignment-${encodeURIComponent(cargo.consignmentId)}`,
        label: 'View delivery details',
        priority: 0,
      });
    if (
      mode === 'BUYER' &&
      cargo.freightView?.state === 'ESTIMATED' &&
      !['complete', 'cancelled'].includes(stage)
    )
      actions.push({
        id: `freight-${cargo.consignmentId}`,
        title: 'Review proposed freight',
        detail,
        href: base,
        label: 'Review freight',
        priority: 1,
      });
  }
  const payment = paymentSummarySchema.safeParse(order.paymentSummary);
  if (
    mode === 'BUYER' &&
    payment.success &&
    payment.data.state === 'AVAILABLE' &&
    payment.data.advanceDueMinor !== null &&
    payment.data.recordedAdvanceMinor !== null &&
    BigInt(payment.data.advanceDueMinor) >
      BigInt(payment.data.recordedAdvanceMinor)
  )
    actions.push({
      id: `advance-${order.orderId}`,
      title: 'Review demo advance',
      detail: order.orderReference,
      href: base,
      label: 'View payment details',
      priority: 2,
    });
  return actions;
}
export function threadAction(
  thread: NegotiationThread,
  businessId: string,
): DashboardAction | null {
  if (
    !thread.proposerBusinessId ||
    thread.proposerBusinessId === businessId ||
    ![thread.buyerId, thread.sellerId].includes(thread.proposerBusinessId)
  )
    return null;
  return {
    id: `offer-${thread.id}`,
    title: 'Respond to an offer',
    detail: `${thread.productTitle} · ${thread.buyerId === businessId ? thread.sellerName : thread.buyerName}`,
    href: `/negotiations?offer=${encodeURIComponent(thread.id)}`,
    label: 'Review offer',
    priority: 0,
  };
}

/** Missing monetary snapshots are unknown, never a zero-value order. */
export function goodsValueMinor(
  orders: readonly AggregateOrder[],
  businessId: string,
  mode: 'BUYER' | 'SELLER',
): string | null {
  const values = orders
    .filter((order) => order.status !== 'cancelled')
    .flatMap((order) =>
      mode === 'BUYER'
        ? [order.goodsSubtotalMinor]
        : scopedCargo(order, businessId, mode)
            .filter((cargo) => cargoStage(cargo) !== 'cancelled')
            .map((cargo) => cargo.goodsSubtotalMinor),
    );
  if (
    values.some(
      (value) =>
        value == null ||
        (typeof value === 'number' && !Number.isSafeInteger(value)) ||
        !/^\d+$/.test(String(value)),
    )
  )
    return null;
  return values
    .reduce<bigint>((sum, value) => sum + BigInt(value!), 0n)
    .toString();
}
