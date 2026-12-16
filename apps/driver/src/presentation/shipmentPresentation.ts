import type { Shipment, ShipmentStatus } from '@/src/models/shipment';
import type { Trip } from '@/src/models/trip';
import type { DriverMessages } from '@/src/i18n/messages';
import type { DriverLanguage } from '@/src/i18n/driverLanguage';

export function shipmentStatus(
  consignmentStatus: unknown,
  tripStatus: unknown,
): ShipmentStatus {
  const cargo = String(consignmentStatus || '').toUpperCase();
  const state = cargo || String(tripStatus || '').toUpperCase();
  if (state === 'CANCELLED') return 'cancelled';
  if (state === 'DELIVERED' || state === 'COMPLETED') return 'delivered';
  if (state === 'DISPUTED') return 'disputed';
  if (state === 'DELIVERY_PENDING_CONFIRMATION' || state === 'AT_DELIVERY')
    return 'at_delivery';
  if (state === 'IN_TRANSIT' || state === 'IN_PROGRESS') return 'in_transit';
  if (state === 'LOADED' || state === 'LOADING') return 'loaded';
  if (state === 'AT_PICKUP') return 'at_pickup';
  // Non-terminal trip stages can supplement cargo that is still assigned.
  if (cargo === 'ASSIGNED' && tripStatus === 'AT_PICKUP') return 'at_pickup';
  if (cargo === 'ASSIGNED' && tripStatus === 'LOADING') return 'loaded';
  return 'allocated';
}
export function statusLabel(
  status: ShipmentStatus,
  m: DriverMessages,
  awaitingBuyer = false,
) {
  if (awaitingBuyer) return m.awaitingBuyer;
  return {
    allocated: m.allocated,
    at_pickup: m.atPickup,
    loaded: m.loaded,
    in_transit: m.inTransit,
    at_delivery: m.atDelivery,
    delivered: m.completed,
    disputed: m.disputed,
    cancelled: m.cancelled,
  }[status];
}
export function nextStep(
  work: Pick<Shipment, 'status' | 'cargoReady' | 'awaitingBuyerConfirmation'>,
  m: DriverMessages,
) {
  if (work.awaitingBuyerConfirmation) return m.awaitingBuyerHelp;
  switch (work.status) {
    case 'allocated':
      return work.cargoReady === false
        ? m.packagingPending
        : work.cargoReady === undefined
          ? m.packagingUnknown
          : m.assignedHelp;
    case 'at_pickup':
      return m.atPickupHelp;
    case 'loaded':
      return m.loadingHelp;
    case 'in_transit':
      return m.transitHelp;
    case 'at_delivery':
      return m.atDeliveryHelp;
    case 'delivered':
      return m.deliveredHelp;
    case 'disputed':
      return m.disputedHelp;
    case 'cancelled':
      return m.cancelledHelp;
  }
}
export function tripNextStep(trip: Trip, m: DriverMessages) {
  if (trip.status === 'unloading')
    return trip.awaitingBuyerConfirmation
      ? m.awaitingBuyerHelp
      : m.unloadingHelp;
  return nextStep(
    {
      status:
        trip.status === 'assigned'
          ? 'allocated'
          : trip.status === 'loading'
            ? 'loaded'
            : trip.status,
      cargoReady: trip.cargoReady,
      awaitingBuyerConfirmation: trip.awaitingBuyerConfirmation,
    },
    m,
  );
}
export function isCurrentShipment(shipment: Shipment) {
  return (
    !['delivered', 'cancelled'].includes(shipment.status) &&
    !['completed', 'cancelled'].includes(shipment.assignmentStatus)
  );
}
export function shipmentAction(shipment: Shipment) {
  if (
    !shipment.tripId ||
    shipment.status === 'cancelled' ||
    shipment.status === 'disputed' ||
    (shipment.status !== 'delivered' &&
      ['completed', 'cancelled'].includes(shipment.assignmentStatus))
  )
    return null;
  const path =
    shipment.status === 'delivered'
      ? '/(app)/trip/summary'
      : shipment.status === 'allocated' || shipment.status === 'at_pickup'
        ? '/(app)/trip/pickup'
        : '/(app)/trip/active';
  return {
    pathname: path,
    params: { tripId: shipment.tripId, consignmentId: shipment.shipmentId },
  };
}
export function formatSchedule(
  value: string | undefined,
  language: DriverLanguage,
  m: DriverMessages,
) {
  if (!value || !Number.isFinite(Date.parse(value))) return m.unknownSchedule;
  return new Date(value).toLocaleString(
    { en: 'en-IN', hi: 'hi-IN', kn: 'kn-IN' }[language],
    {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    },
  );
}
