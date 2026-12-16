import { expect, it } from 'vitest';
import type { AggregateOrder, SupplierConsignment } from '@/types/order';
import {
  cargoStage,
  defaultOrdersView,
  filterOrders,
  orderNextAction,
  orderStage,
  ordersReturnTo,
  ordersBackPath,
  preserveOrdersView,
  ownsOrderRole,
  parseOrdersView,
  scopedGoodsMinor,
  visibleConsignments,
} from './orders-list';
function cargo(
  id: string,
  seller = 'seller',
  backendStatus = 'PENDING',
): SupplierConsignment {
  return {
    consignmentId: id,
    supplierId: seller,
    supplierName: seller,
    originLocation: 'Bhiwandi',
    destinationLocation: 'Vadodara',
    items: [],
    goodsSubtotal: 100,
    goodsSubtotalMinor: '10000',
    allocatedFreight: null,
    consignmentTotal: null,
    status: 'assigned',
    backendStatus,
    isCargoReady: false,
  };
}
function order(id = 'a'): AggregateOrder {
  return {
    orderId: id,
    orderReference: 'ORD-' + id,
    buyerId: 'buyer',
    buyerBusinessName: 'Buyer',
    consignments: [cargo('cargo')],
    aggregateGoodsAmount: 100,
    goodsSubtotalMinor: '10000',
    aggregateFreightAmount: null,
    aggregateOrderTotal: 100,
    additionalCharges: 0,
    advanceAmountRequired: null,
    remainingBalanceAmount: null,
    status: 'confirmed',
    financialScope: 'BUYER_ORDER',
    timeline: [],
    createdAt: '2026-12-14T00:00:00Z',
    updatedAt: '2026-12-14T00:00:00Z',
  };
}
it('separates Buyer/Seller membership and limits Seller cargo to their own consignments', () => {
  const record = {
    ...order(),
    consignments: [cargo('foreign'), cargo('own', 'seller-two')],
  };
  expect(ownsOrderRole(record, 'buyer', 'BUYER')).toBe(true);
  expect(ownsOrderRole(record, 'seller-two', 'SELLER')).toBe(true);
  expect(ownsOrderRole(record, 'buyer', 'SELLER')).toBe(false);
  expect(
    visibleConsignments(record, 'seller-two').map((c) => c.consignmentId),
  ).toEqual(['own']);
  expect(visibleConsignments(record, 'outsider')).toEqual([]);
});
it('includes confirmed orders in Active without classifying unknown or delivered status as active', () => {
  expect(
    filterOrders(
      [
        order('confirmed'),
        { ...order('unknown'), status: 'unknown' as never },
        { ...order('done'), status: 'delivered' },
      ],
      { ...defaultOrdersView, status: 'active' },
      'buyer',
    ).map((o) => o.orderId),
  ).toEqual(['confirmed']);
});
it('keeps overall order and individual cargo stages distinct and labels delivered accurately', () => {
  expect(orderStage('delivered')).toBe('Delivered');
  expect(cargoStage(cargo('one', 'seller', 'LOADED'))).toBe('In transit');
  expect(cargoStage(cargo('two', 'seller', 'DELIVERED'))).toBe('Delivered');
  expect(cargoStage(cargo('missing', 'seller', 'UNRECOGNIZED'))).toBe(
    'Status unavailable',
  );
});
it('links Seller preparation to their exact consignment rather than another supplier’s first row', () => {
  const record = {
    ...order(),
    consignments: [cargo('foreign', 'other'), cargo('mine', 'seller')],
  };
  expect(orderNextAction(record, 'seller')).toMatchObject({
    label: 'Prepare pickup',
    href: '/orders/a#consignment-mine',
  });
});
it('links Buyer handover to the delivery with saved evidence and does not infer PIN readiness from transit', () => {
  const record = {
    ...order(),
    status: 'in_transit' as const,
    consignments: [
      cargo('one', 'seller', 'LOADED'),
      {
        ...cargo('two', 'other', 'DELIVERED_PENDING_CONFIRMATION'),
        deliveryReceiptReady: true,
      },
    ],
  };
  expect(orderNextAction(record, 'buyer')).toMatchObject({
    label: 'Review delivery PIN',
    href: '/orders/a/fulfilment#cargo-two',
  });
  expect(
    orderNextAction(
      { ...record, consignments: [cargo('one', 'seller', 'LOADED')] },
      'buyer',
    ).label,
  ).toBe('View delivery progress');
});
it('does not treat a completed order label as proof that unfinished consignments were delivered', () => {
  expect(
    orderNextAction({ ...order(), status: 'delivered' }, 'buyer').label,
  ).toBe('Review delivery status');
  expect(
    orderNextAction(
      {
        ...order(),
        status: 'delivered',
        consignments: [cargo('done', 'seller', 'DELIVERED')],
      },
      'buyer',
    ),
  ).toMatchObject({ label: 'View delivery summary', actionable: false });
});
it('uses exact authorized goods money and leaves missing Seller amounts unknown', () => {
  const record = {
    ...order(),
    goodsSubtotalMinor: '999999999999999999',
    consignments: [cargo('one'), cargo('private', 'other')],
  };
  expect(scopedGoodsMinor(record, 'seller')).toBe(10000n);
  expect(scopedGoodsMinor(record, 'buyer')).toBe(999999999999999999n);
  expect(
    scopedGoodsMinor(
      {
        ...record,
        consignments: [{ ...cargo('one'), goodsSubtotalMinor: undefined }],
      },
      'seller',
    ),
  ).toBeUndefined();
  expect(scopedGoodsMinor(record, 'outsider')).toBeUndefined();
  expect(
    scopedGoodsMinor({ ...record, goodsSubtotalMinor: '0' }, 'buyer'),
  ).toBe(0n);
});
it('sorts actionable work before completed rows, then newest, with undated rows last in either date direction', () => {
  const active = order('active'),
    done = {
      ...order('done'),
      status: 'delivered' as const,
      consignments: [cargo('done', 'seller', 'DELIVERED')],
      createdAt: '2026-12-15T00:00:00Z',
    },
    undated = { ...order('undated'), createdAt: '' };
  expect(
    filterOrders([done, undated, active], defaultOrdersView, 'buyer').map(
      (o) => o.orderId,
    ),
  ).toEqual(['active', 'undated', 'done']);
  expect(
    filterOrders(
      [undated, done, active],
      { ...defaultOrdersView, sort: 'oldest' },
      'buyer',
    ).map((o) => o.orderId),
  ).toEqual(['active', 'done', 'undated']);
});
it('sorts exact large money and puts unknown amounts last, rather than zero', () => {
  const low = { ...order('low'), goodsSubtotalMinor: '900719925474099300' },
    high = { ...order('high'), goodsSubtotalMinor: '900719925474099301' },
    missing = { ...order('missing'), goodsSubtotalMinor: undefined };
  expect(
    filterOrders(
      [high, missing, low],
      { ...defaultOrdersView, sort: 'amount_asc' },
      'buyer',
    ).map((o) => o.orderId),
  ).toEqual(['low', 'high', 'missing']);
});
it('persists encoded filters but resets them across business or role boundaries', () => {
  const view = {
    ...defaultOrdersView,
    q: 'Rice & feed',
    status: 'active' as const,
    sort: 'oldest' as const,
    page: 2,
  };
  const url = ordersReturnTo(view, 'buyer', 'BUYER');
  expect(
    parseOrdersView(new URLSearchParams(url.split('?')[1]), 'buyer', 'BUYER'),
  ).toEqual(view);
  expect(
    parseOrdersView(new URLSearchParams(url.split('?')[1]), 'other', 'BUYER'),
  ).toEqual(defaultOrdersView);
  expect(
    parseOrdersView(new URLSearchParams(url.split('?')[1]), 'buyer', 'SELLER'),
  ).toEqual(defaultOrdersView);
  expect(
    parseOrdersView(
      new URLSearchParams('page=Infinity&sort=invalid'),
      'buyer',
      'BUYER',
    ).page,
  ).toBe(1);
});

it('keeps list filters through details/progress while rejecting external or malformed return targets', () => {
  const path = '/orders?q=Rice&status=active';
  expect(ordersBackPath(path)).toBe(path);
  expect(preserveOrdersView('/orders/order-a/fulfilment', path)).toBe(
    '/orders/order-a/fulfilment?returnTo=' + encodeURIComponent(path),
  );
  for (const value of [
    'https://evil.test',
    '//evil.test',
    'javascript:alert(1)',
    '/orders/other',
    '/orders\\evil',
    '/orders\n?x=1',
    null,
    ['/orders'],
  ])
    expect(ordersBackPath(value)).toBe('/orders');
});
