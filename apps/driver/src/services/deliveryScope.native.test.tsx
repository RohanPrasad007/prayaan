import {
  scopeDeliveryTrip,
  deliveryHandoverVerified,
  deliveryReceiptComplete,
} from './deliveryScope';
const trip = {
  shipmentId: 'a',
  status: 'in_transit',
  destination: { city: 'Final route city' },
  origin: { city: 'Initial route city' },
  consignments: [
    {
      id: 'a',
      status: 'DELIVERY_PENDING_CONFIRMATION',
      delivery_receipt_verified_at: '2026-12-12T18:18:00Z',
      destination: { city: 'Vadodara' },
    },
    { id: 'b', status: 'IN_TRANSIT', destination: { city: 'Changodar' } },
  ],
} as any;
it('keeps next Buyer address and verified state separate from the earlier Buyer', () => {
  const a = scopeDeliveryTrip(trip, 'a'),
    b = scopeDeliveryTrip(trip, 'b');
  expect(a.destination.city).toBe('Vadodara');
  expect(deliveryHandoverVerified(a)).toBe(true);
  expect(b.shipmentId).toBe('b');
  expect(b.destination.city).toBe('Changodar');
  expect(deliveryHandoverVerified(b)).toBe(false);
  expect(b.awaitingBuyerConfirmation).toBe(false);
});
it('rejects ambiguous or foreign delivery identities instead of using the first cargo', () => {
  expect(() => scopeDeliveryTrip(trip)).toThrow('exact delivery');
  expect(() => scopeDeliveryTrip(trip, 'outside')).toThrow('not on this trip');
});
it('permits a single unambiguous delivery without a consignment parameter', () => {
  expect(
    scopeDeliveryTrip({ ...trip, consignments: [trip.consignments[1]] })
      .shipmentId,
  ).toBe('b');
});

it('distinguishes final receipt from an earlier verified pending PIN without leaking another Buyer state', () => {
  const pending = scopeDeliveryTrip(trip, 'a');
  expect(deliveryHandoverVerified(pending)).toBe(true);
  expect(deliveryReceiptComplete(pending)).toBe(false);
  const completed = scopeDeliveryTrip(
    {
      ...trip,
      consignments: trip.consignments.map((c: any) =>
        c.id === 'a' ? { ...c, status: 'DELIVERED' } : c,
      ),
    },
    'a',
  );
  expect(deliveryReceiptComplete(completed)).toBe(true);
  expect(
    deliveryReceiptComplete(
      scopeDeliveryTrip({ ...trip, consignments: completed.consignments }, 'b'),
    ),
  ).toBe(false);
});
