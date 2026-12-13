import type { Trip } from '@/src/models';
import { mapStopAddress } from './api/stopAddress';

/** A route's final gate is not the current Buyer's booked delivery. */
export function scopeDeliveryTrip(trip: Trip, requestedId?: string): Trip {
  const cargo = trip.consignments ?? [];
  if (!requestedId && cargo.length > 1)
    throw new Error('Select the exact delivery from Current Pooled Stops.');
  const id = requestedId || cargo[0]?.id || trip.shipmentId;
  const selected = cargo.find((c) => c.id === id);
  if (
    !id ||
    (cargo.length > 0 && !selected) ||
    (!cargo.length && requestedId && requestedId !== trip.shipmentId)
  )
    throw new Error(
      'Selected delivery is not on this trip. Refresh its booked stops.',
    );
  return {
    ...trip,
    shipmentId: id,
    ...(selected?.origin ? { origin: mapStopAddress(selected.origin) } : {}),
    ...(selected?.destination
      ? { destination: mapStopAddress(selected.destination) }
      : {}),
    ...(selected?.status
      ? {
          awaitingBuyerConfirmation:
            selected.status.toUpperCase() === 'DELIVERY_PENDING_CONFIRMATION',
        }
      : {}),
  };
}
export function deliveryHandoverVerified(trip: Trip): boolean {
  const selected = trip.consignments?.find((c) => c.id === trip.shipmentId);
  return (
    selected?.status?.toUpperCase() === 'DELIVERED' ||
    !!selected?.delivery_receipt_verified_at ||
    ((trip.consignments?.length ?? 0) <= 1 && trip.status === 'delivered')
  );
}

/** Completion is persisted receipt state, not merely an older consumed PIN. */
export function deliveryReceiptComplete(trip: Trip): boolean {
  const selected = trip.consignments?.find((c) => c.id === trip.shipmentId);
  return (
    selected?.status?.toUpperCase() === 'DELIVERED' ||
    ((trip.consignments?.length ?? 0) <= 1 && trip.status === 'delivered')
  );
}
