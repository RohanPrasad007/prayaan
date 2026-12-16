import {
  formatSchedule,
  nextStep,
  shipmentAction,
  shipmentStatus,
} from './shipmentPresentation';
import { driverMessages } from '@/src/i18n/messages';
import type { Shipment } from '@/src/models';
const m = driverMessages('en');
it('keeps cargo status authoritative for partial delivery and cancelled work', () => {
  expect(shipmentStatus('DELIVERED', 'IN_PROGRESS')).toBe('delivered');
  expect(shipmentStatus('IN_TRANSIT', 'DELIVERED')).toBe('in_transit');
  expect(shipmentStatus('ASSIGNED', 'DELIVERED')).toBe('allocated');
  expect(shipmentStatus('CANCELLED', 'ACKNOWLEDGED')).toBe('cancelled');
  expect(shipmentStatus('DELIVERY_PENDING_CONFIRMATION', 'ACKNOWLEDGED')).toBe(
    'at_delivery',
  );
});
it('does not assert packaging or handover readiness for assignments', () => {
  expect(nextStep({ status: 'allocated', cargoReady: false }, m)).toBe(
    m.packagingPending,
  );
  expect(nextStep({ status: 'allocated' }, m)).toBe(m.packagingUnknown);
  expect(nextStep({ status: 'allocated', cargoReady: true }, m)).toContain(
    'accepted freight',
  );
  expect(
    nextStep({ status: 'at_delivery', awaitingBuyerConfirmation: true }, m),
  ).toBe(m.awaitingBuyerHelp);
});
it('binds every action to its trip and consignment, including historical summaries', () => {
  expect(
    shipmentAction({
      tripId: 'old-trip',
      shipmentId: 'old-cargo',
      status: 'delivered',
    } as Shipment),
  ).toEqual({
    pathname: '/(app)/trip/summary',
    params: { tripId: 'old-trip', consignmentId: 'old-cargo' },
  });
  expect(
    shipmentAction({ shipmentId: 'unlinked', status: 'allocated' } as Shipment),
  ).toBeNull();
  expect(
    shipmentAction({ tripId: 'cancelled', status: 'cancelled' } as Shipment),
  ).toBeNull();
});
it('shows missing or invalid schedules honestly in either language', () => {
  expect(formatSchedule('', 'en', m)).toBe(m.unknownSchedule);
  expect(formatSchedule('invalid', 'en', m)).toBe(m.unknownSchedule);
  expect(formatSchedule(undefined, 'hi', driverMessages('hi'))).toBe(
    driverMessages('hi').unknownSchedule,
  );
  expect(formatSchedule('2026-12-07T12:00:00Z', 'en', m)).toContain('2026');
});
it('prevents work actions for an ended assignment without hiding a completed delivery summary', () => {
  for (const assignmentStatus of ['completed', 'cancelled'] as const) {
    expect(
      shipmentAction({
        shipmentId: 'cargo',
        tripId: 'trip',
        status: 'allocated',
        assignmentStatus,
      } as Shipment),
    ).toBeNull();
    expect(
      shipmentAction({
        shipmentId: 'cargo',
        tripId: 'trip',
        status: 'delivered',
        assignmentStatus,
      } as Shipment)?.params.consignmentId,
    ).toBe('cargo');
  }
});
