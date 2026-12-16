import { expect, it } from 'vitest';
import type { AggregateOrder, SupplierConsignment } from '@/types/order';
import type { NegotiationThread } from '@/types/negotiation';
import {
  activeThreads,
  cargoStage,
  goodsValueMinor,
  orderActions,
  recent,
  scopedCargo,
  scopedOrders,
  threadAction,
} from './dashboard-model';
const cargo = (changes: Partial<SupplierConsignment> = {}) =>
  ({
    consignmentId: 'cargo',
    supplierId: 'seller',
    supplierName: 'Rice Mills',
    originLocation: 'Bhiwandi',
    destinationLocation: 'Vadodara',
    items: [],
    goodsSubtotal: 100,
    goodsSubtotalMinor: '10000',
    allocatedFreight: null,
    consignmentTotal: null,
    status: 'assigned',
    backendStatus: 'ASSIGNED',
    ...changes,
  }) as SupplierConsignment;
const order = (changes: Partial<AggregateOrder> = {}) =>
  ({
    orderId: 'order',
    orderReference: 'ORD-1',
    buyerId: 'buyer',
    buyerBusinessName: 'Buyer',
    consignments: [cargo()],
    status: 'assigned',
    aggregateGoodsAmount: 100,
    goodsSubtotalMinor: '10000',
    createdAt: '2026-12-12T00:00:00Z',
    updatedAt: '2026-12-13T00:00:00Z',
    ...changes,
  }) as AggregateOrder;
const thread = (changes: Partial<NegotiationThread> = {}) =>
  ({
    id: 'offer',
    buyerId: 'buyer',
    sellerId: 'seller',
    buyerName: 'Buyer',
    sellerName: 'Seller',
    proposerBusinessId: 'seller',
    status: 'open',
    productTitle: 'Rice',
    updatedAt: '2026-12-13T00:00:00Z',
    createdAt: '2026-12-12T00:00:00Z',
    ...changes,
  }) as NegotiationThread;
it('never treats a moving pooled trip as proof that assigned cargo was collected', () => {
  expect(
    cargoStage(cargo({ status: 'in_transit', tripStatus: 'IN_PROGRESS' })),
  ).toBe('awaiting');
  expect(cargoStage(cargo({ backendStatus: 'READY' }))).toBe('awaiting');
  expect(cargoStage(cargo({ backendStatus: 'IN_TRANSIT' }))).toBe('moving');
  expect(
    cargoStage(cargo({ backendStatus: undefined, status: 'in_transit' })),
  ).toBe('unknown');
  expect(
    cargoStage(cargo({ backendStatus: 'DELIVERY_PENDING_CONFIRMATION' })),
  ).toBe('receipt');
});
it('scopes Seller work to its own consignments and preserves mixed stages', () => {
  const mixed = order({
    consignments: [
      cargo({ backendStatus: 'IN_TRANSIT' }),
      cargo({
        consignmentId: 'other',
        supplierId: 'other-seller',
        backendStatus: 'READY',
      }),
    ],
  });
  expect(scopedCargo(mixed, 'seller', 'SELLER')).toHaveLength(1);
  expect(orderActions(mixed, 'seller', 'SELLER')).toEqual([]);
  expect(scopedOrders([mixed], 'stranger', 'SELLER')).toEqual([]);
  expect(scopedOrders([mixed], 'stranger', 'BUYER')).toEqual([]);
  expect(scopedCargo(mixed, 'buyer', 'BUYER').map(cargoStage)).toEqual([
    'moving',
    'awaiting',
  ]);
});
it('derives review links from confirmed facts without authorizing payment or pickup', () => {
  const ready = order({
    consignments: [cargo({ packingVersion: 2, isCargoReady: false })],
  });
  expect(orderActions(ready, 'seller', 'SELLER')).toMatchObject([
    { title: 'Confirm cargo readiness', href: '/orders/order#pickup-cargo' },
  ]);
  expect(orderActions(order(), 'seller', 'SELLER')[0].title).toBe(
    'Review packing and pickup',
  );
  expect(
    orderActions(
      order({ consignments: [cargo({ isCargoReady: true })] }),
      'seller',
      'SELLER',
    )[0].label,
  ).toBe('Manage pickup');
  const receipt = order({
    consignments: [cargo({ backendStatus: 'DELIVERY_PENDING_CONFIRMATION' })],
  });
  expect(orderActions(receipt, 'buyer', 'BUYER')[0]).toMatchObject({
    label: 'View delivery details',
    href: '/orders/order#consignment-cargo',
  });
  expect(
    orderActions(order({ paymentSummary: null }), 'buyer', 'BUYER'),
  ).toEqual([]);
});
it('filters closed/expired/other-party threads and only names the known responder', () => {
  const values = [
    thread(),
    thread({ id: 'closed', status: 'accepted' }),
    thread({ id: 'expired', validUntil: '2026-01-01' }),
    thread({ id: 'other', buyerId: 'other' }),
  ];
  expect(
    activeThreads(values, 'buyer', 'BUYER', Date.parse('2026-12-14')),
  ).toHaveLength(1);
  expect(threadAction(thread(), 'buyer')).toMatchObject({
    href: '/negotiations?offer=offer',
    title: 'Respond to an offer',
  });
  expect(
    threadAction(thread({ proposerBusinessId: 'buyer' }), 'buyer'),
  ).toBeNull();
  expect(
    threadAction(thread({ proposerBusinessId: 'unknown' }), 'buyer'),
  ).toBeNull();
});
it('sorts recent work deterministically without mutating cached arrays', () => {
  const rows = [
    { id: 'b', date: 'invalid' },
    { id: 'a', date: 'invalid' },
    { id: 'new', date: '2026-12-14' },
  ];
  expect(
    recent(
      rows,
      (r) => r.date,
      (r) => r.id,
    ).map((r) => r.id),
  ).toEqual(['new', 'a', 'b']);
  expect(rows[0].id).toBe('b');
});
it('keeps absent money unknown, excludes cancelled orders and withholds other Seller amounts', () => {
  expect(
    goodsValueMinor(
      [order({ goodsSubtotalMinor: undefined })],
      'buyer',
      'BUYER',
    ),
  ).toBeNull();
  expect(
    goodsValueMinor(
      [order(), order({ status: 'cancelled', goodsSubtotalMinor: '999999' })],
      'buyer',
      'BUYER',
    ),
  ).toBe('10000');
  expect(
    goodsValueMinor(
      [
        order({
          consignments: [
            cargo(),
            cargo({ supplierId: 'other', goodsSubtotalMinor: '999999' }),
          ],
        }),
      ],
      'seller',
      'SELLER',
    ),
  ).toBe('10000');
});
