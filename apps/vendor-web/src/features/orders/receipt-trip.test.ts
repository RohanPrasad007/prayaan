import { expect, it } from 'vitest';
import { projectedConsignmentTrip, receiptTrip } from './receipt-trip';
const id = (n: number) =>
  `550e8400-e29b-41d4-a716-${String(n).padStart(12, '0')}`;
const orderId = id(1),
  a = id(2),
  b = id(3),
  tripA = id(4),
  tripB = id(5);
it('never falls back to the first cargo trip for a missing second cargo association', () => {
  const order: any = {
    orderId,
    journey: [{ consignmentId: a, trip: { id: tripA, status: 'IN_PROGRESS' } }],
  };
  expect(
    receiptTrip(order, {
      consignmentId: b,
      status: 'delivery_pending_confirmation',
    } as any),
  ).toEqual({ state: 'MISSING' });
  expect(
    projectedConsignmentTrip(orderId, b, 'DELIVERY_PENDING_CONFIRMATION', [
      ...order.journey,
      { consignmentId: b, trip: { id: tripB, status: 'IN_PROGRESS' } },
    ]),
  ).toEqual({ state: 'RESOLVED', tripId: tripB });
});
it('rejects ambiguity, mismatch and terminal history but preserves seller-managed flow', () => {
  const link = (id: string, status = 'IN_PROGRESS') => ({
    orderId,
    consignmentId: b,
    trip: { id, status },
  });
  expect(
    projectedConsignmentTrip(orderId, b, 'DELIVERY_PENDING_CONFIRMATION', [
      link(tripA),
      link(tripB),
    ]),
  ).toEqual({ state: 'AMBIGUOUS' });
  expect(
    projectedConsignmentTrip(orderId, b, 'DELIVERY_PENDING_CONFIRMATION', [
      { ...link(tripA), orderId: a },
    ]),
  ).toEqual({ state: 'INVALID' });
  expect(
    projectedConsignmentTrip(orderId, b, 'DELIVERY_PENDING_CONFIRMATION', [
      link(tripA, 'CANCELLED'),
      link(tripB),
    ]),
  ).toEqual({ state: 'RESOLVED', tripId: tripB });
  expect(
    projectedConsignmentTrip(orderId, b, 'DELIVERY_PENDING_CONFIRMATION', [
      { ...link(tripA), tripResolution: { state: 'RESOLVED', tripId: tripB } },
    ]),
  ).toEqual({ state: 'INVALID' });
  expect(
    receiptTrip(
      { orderId } as any,
      { consignmentId: b, sellerDispatch: {} } as any,
    ),
  ).toEqual({ state: 'SELLER_MANAGED' });
});
it('does not recover an ambiguous canonical projection from its historical links or a stale flattened trip', () => {
  expect(
    projectedConsignmentTrip(orderId, b, 'DELIVERY_PENDING_CONFIRMATION', [
      {
        orderId,
        consignmentId: b,
        trip: null,
        tripResolution: { state: 'AMBIGUOUS' },
        tripHistory: [{ id: tripA, status: 'IN_PROGRESS' }],
      },
    ]),
  ).toEqual({ state: 'AMBIGUOUS' });
  expect(
    receiptTrip(
      { orderId } as any,
      {
        consignmentId: b,
        tripId: tripA,
        tripResolution: { state: 'RESOLVED', tripId: tripB },
      } as any,
    ),
  ).toEqual({ state: 'INVALID' });
});
