import type { AggregateOrder, SupplierConsignment } from '@/types/order';
export type OrdersRole = 'BUYER' | 'SELLER';
export type OrdersView = {
  q: string;
  status: 'all' | 'active' | 'delivered' | 'issues' | 'cancelled';
  sort: 'actionable' | 'newest' | 'oldest' | 'amount_desc' | 'amount_asc';
  page: number;
};
export const defaultOrdersView: OrdersView = {
  q: '',
  status: 'all',
  sort: 'actionable',
  page: 1,
};
export function parseOrdersView(
  params: URLSearchParams,
  businessId: string,
  role: OrdersRole,
): OrdersView {
  if (
    (params.has('business') && params.get('business') !== businessId) ||
    (params.has('view') && params.get('view') !== role.toLowerCase())
  )
    return { ...defaultOrdersView };
  const status = params.get('status'),
    sort = params.get('sort'),
    page = Number(params.get('page') || 1);
  return {
    q: (params.get('q') || '').slice(0, 160),
    status: ['all', 'active', 'delivered', 'issues', 'cancelled'].includes(
      status || '',
    )
      ? (status as OrdersView['status'])
      : 'all',
    sort: [
      'actionable',
      'newest',
      'oldest',
      'amount_desc',
      'amount_asc',
    ].includes(sort || '')
      ? (sort as OrdersView['sort'])
      : 'actionable',
    page: Number.isInteger(page) && page > 0 && page <= 7 ? page : 1,
  };
}
export function ordersReturnTo(
  view: OrdersView,
  businessId: string,
  role: OrdersRole,
) {
  const params = new URLSearchParams({
    business: businessId,
    view: role.toLowerCase(),
  });
  if (view.q) params.set('q', view.q);
  if (view.status !== 'all') params.set('status', view.status);
  if (view.sort !== 'actionable') params.set('sort', view.sort);
  if (view.page > 1) params.set('page', String(view.page));
  return `/orders?${params}`;
}
export function ownsOrderRole(
  order: AggregateOrder,
  businessId: string,
  role: OrdersRole,
) {
  return role === 'BUYER'
    ? order.buyerId === businessId
    : order.buyerId !== businessId &&
        order.consignments.some((c) => c.supplierId === businessId);
}
export function visibleConsignments(order: AggregateOrder, businessId: string) {
  return order.buyerId === businessId
    ? order.consignments
    : order.consignments.filter((c) => c.supplierId === businessId);
}
export function orderStage(status: string) {
  return (
    (
      {
        placed: 'Placed',
        confirmed: 'Confirmed',
        assigned: 'Assigned',
        ready_for_dispatch: 'Ready for dispatch',
        in_transit: 'In transit',
        delivery_pending_confirmation: 'Delivery confirmation pending',
        delivered: 'Delivered',
        issue_raised: 'Issue reported',
        cancelled: 'Cancelled',
      } as Record<string, string>
    )[status] || 'Status unavailable'
  );
}
export function cargoStage(cargo: SupplierConsignment) {
  const state = (cargo.backendStatus || cargo.status || '').toUpperCase();
  return (
    (
      {
        PENDING: 'Pickup preparation',
        CREATED: 'Pickup preparation',
        PLACED: 'Pickup preparation',
        CONFIRMED: 'Pickup preparation',
        ASSIGNED: 'Assigned',
        READY: 'Ready for pickup',
        READY_FOR_PICKUP: 'Ready for pickup',
        LOADED: 'In transit',
        IN_TRANSIT: 'In transit',
        DELIVERED_PENDING_CONFIRMATION: 'Receipt pending',
        DELIVERY_PENDING_CONFIRMATION: 'Receipt pending',
        DELIVERED: 'Delivered',
        COMPLETED: 'Delivered',
        CANCELLED: 'Cancelled',
        ISSUE_RAISED: 'Issue reported',
      } as Record<string, string>
    )[state] || 'Status unavailable'
  );
}
export function orderNextAction(order: AggregateOrder, businessId: string) {
  const cargo = visibleConsignments(order, businessId),
    buyer = order.buyerId === businessId;
  const base = `/orders/${encodeURIComponent(order.orderId)}`;
  if (order.status === 'cancelled')
    return {
      label: 'View cancelled order',
      hint: 'This order is cancelled.',
      href: base,
      actionable: false,
    };
  if (order.status === 'issue_raised')
    return {
      label: 'Review issue',
      hint: 'An issue is recorded. Review current details before acting.',
      href: base,
      actionable: true,
    };
  if (
    order.status === 'delivered' &&
    (!cargo.some((c) => cargoStage(c) === 'Delivered') ||
      cargo.some((c) => !['Delivered', 'Cancelled'].includes(cargoStage(c))))
  )
    return {
      label: 'Review delivery status',
      hint: 'Order and consignment completion need checking in current details.',
      href: base,
      actionable: true,
    };
  if (order.status === 'delivered')
    return {
      label: 'View delivery summary',
      hint: 'Delivery status is complete. Payment records are separate.',
      href: base,
      actionable: false,
    };
  if (!cargo.length)
    return {
      label: 'Review order',
      hint: 'Consignment details are unavailable in this view.',
      href: base,
      actionable: false,
    };
  if (buyer) {
    const delivery = cargo.find(
      (c) =>
        c.deliveryReceiptReady &&
        !c.deliveryReceiptVerifiedAt &&
        cargoStage(c) !== 'Delivered' &&
        cargoStage(c) !== 'Cancelled',
    );
    if (delivery)
      return {
        label: 'Review delivery PIN',
        hint: 'Review the selected delivery and its saved proof before sharing a PIN.',
        href: `${base}/fulfilment#cargo-${encodeURIComponent(delivery.consignmentId)}`,
        actionable: true,
      };
    const payment = order.paymentSummary;
    if (
      payment?.state === 'AVAILABLE' &&
      payment.advanceDueMinor &&
      /^\d+$/.test(payment.advanceDueMinor) &&
      payment.recordedAdvanceMinor != null &&
      /^\d+$/.test(payment.recordedAdvanceMinor) &&
      BigInt(payment.recordedAdvanceMinor) < BigInt(payment.advanceDueMinor)
    )
      return {
        label: 'Review demo advance',
        hint: 'The saved demo advance is below its recorded schedule. Review current amounts.',
        href: base,
        actionable: true,
      };
    if (
      ['placed', 'confirmed'].includes(order.status) &&
      order.freightView?.state !== 'ACCEPTED'
    )
      return {
        label: 'Review freight',
        hint: 'Current freight acceptance is not confirmed here. Open the order to review it.',
        href: base,
        actionable: true,
      };
  } else {
    const preparing = cargo.find(
      (c) =>
        ['Pickup preparation', 'Assigned'].includes(cargoStage(c)) &&
        c.isCargoReady === false,
    );
    if (preparing)
      return {
        label: 'Prepare pickup',
        hint: 'Review packing and readiness for your consignment.',
        href: `${base}#consignment-${encodeURIComponent(preparing.consignmentId)}`,
        actionable: true,
      };
    const ready = cargo.find(
      (c) =>
        cargoStage(c) === 'Ready for pickup' ||
        (c.isCargoReady === true &&
          ['Pickup preparation', 'Assigned'].includes(cargoStage(c))),
    );
    if (ready)
      return {
        label: 'Manage pickup',
        hint: 'Review current handover prerequisites before issuing a pickup PIN.',
        href: `${base}#consignment-${encodeURIComponent(ready.consignmentId)}`,
        actionable: true,
      };
  }
  return {
    label: 'View delivery progress',
    hint: 'Check each consignment’s current stage and next step.',
    href: `${base}/fulfilment`,
    actionable: false,
  };
}
function minor(value: unknown): bigint | undefined {
  if (typeof value === 'string' && /^\d+$/.test(value)) return BigInt(value);
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0)
    return BigInt(value);
  return undefined;
}
export function scopedGoodsMinor(
  order: AggregateOrder,
  businessId: string,
): bigint | undefined {
  if (order.buyerId === businessId)
    return order.financialScope === 'BUYER_ORDER'
      ? minor(order.goodsSubtotalMinor)
      : undefined;
  const own = visibleConsignments(order, businessId);
  if (!own.length) return undefined;
  if (
    order.financialScope === 'SELLER_GOODS' &&
    minor(order.goodsSubtotalMinor) !== undefined
  )
    return minor(order.goodsSubtotalMinor);
  const values = own.map((c) => minor(c.goodsSubtotalMinor));
  return values.every((v) => v !== undefined)
    ? values.reduce<bigint>((sum, v) => sum + v!, 0n)
    : undefined;
}
export function filterOrders(
  orders: AggregateOrder[],
  view: OrdersView,
  businessId: string,
) {
  const q = view.q.trim().toLowerCase();
  const filtered = orders.filter((order) => {
    if (
      view.status === 'active' &&
      ![
        'placed',
        'confirmed',
        'assigned',
        'ready_for_dispatch',
        'in_transit',
        'delivery_pending_confirmation',
      ].includes(order.status)
    )
      return false;
    if (view.status === 'delivered' && order.status !== 'delivered')
      return false;
    if (view.status === 'cancelled' && order.status !== 'cancelled')
      return false;
    if (view.status === 'issues' && order.status !== 'issue_raised')
      return false;
    return (
      !q ||
      [
        order.orderReference,
        order.orderId,
        order.buyerId === businessId ? '' : order.buyerBusinessName,
        ...visibleConsignments(order, businessId).flatMap((c) => [
          c.supplierName,
          c.originLocation,
          c.destinationLocation,
          ...c.items.map((i) => i.productTitle),
        ]),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  });
  return filtered.sort((a, b) => {
    if (view.sort === 'actionable') {
      const priority =
        Number(orderNextAction(b, businessId).actionable) -
        Number(orderNextAction(a, businessId).actionable);
      if (priority) return priority;
    }
    if (view.sort === 'amount_desc' || view.sort === 'amount_asc') {
      const av = scopedGoodsMinor(a, businessId),
        bv = scopedGoodsMinor(b, businessId);
      if (av === undefined || bv === undefined)
        return av === bv
          ? a.orderId.localeCompare(b.orderId)
          : av === undefined
            ? 1
            : -1;
      const cmp = av === bv ? 0 : av < bv ? -1 : 1;
      if (cmp) return view.sort === 'amount_desc' ? -cmp : cmp;
    }
    const at = Date.parse(a.createdAt),
      bt = Date.parse(b.createdAt);
    if (!Number.isFinite(at) || !Number.isFinite(bt))
      return !Number.isFinite(at) && !Number.isFinite(bt)
        ? a.orderId.localeCompare(b.orderId)
        : !Number.isFinite(at)
          ? 1
          : -1;
    return (
      (view.sort === 'oldest' ? at - bt : bt - at) ||
      a.orderId.localeCompare(b.orderId)
    );
  });
}

/** Back navigation accepts only this app's list route, never an arbitrary redirect. */
export function ordersBackPath(value: unknown): string {
  if (
    typeof value !== 'string' ||
    value.length > 1500 ||
    /[\\\u0000-\u001f]/.test(value) ||
    !/^\/orders(?:\?|$)/.test(value)
  )
    return '/orders';
  const url = new URL(value, 'https://orders.invalid');
  return url.pathname === '/orders' ? url.pathname + url.search : '/orders';
}
export function preserveOrdersView(path: string, returnTo: string) {
  return returnTo === '/orders'
    ? path
    : `${path}?returnTo=${encodeURIComponent(returnTo)}`;
}
