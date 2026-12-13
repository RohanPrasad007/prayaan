import {
  isTripIdentity,
  resolveConsignmentTrip,
  type TripResolution,
} from '@vt/api-contract/consignment-trip';
import type { AggregateOrder, SupplierConsignment } from '@/types/order';

/** Normalize only the exact cargo's links; history is never a fallback source. */
export function projectedConsignmentTrip(
  orderId: string,
  consignmentId: string,
  consignmentStatus: string,
  journey: any[],
  sellerManaged = false,
): TripResolution {
  const links = journey.filter((link) => link?.consignmentId === consignmentId);
  if (links.some((link) => link.orderId != null && link.orderId !== orderId))
    return { state: 'INVALID' };
  const explicit = links.map((link) => link.tripResolution).filter(Boolean);
  if (explicit.some((r) => r.state !== 'RESOLVED')) {
    const states = new Set(explicit.map((r) => r.state));
    const state = states.size === 1 ? explicit[0].state : 'INVALID';
    return ['MISSING', 'AMBIGUOUS', 'SELLER_MANAGED'].includes(state)
      ? { state }
      : { state: 'INVALID' };
  }
  if (
    links.some(
      (link) =>
        link.tripResolution?.state === 'RESOLVED' &&
        link.tripResolution.tripId !== link.trip?.id,
    )
  )
    return { state: 'INVALID' };
  return resolveConsignmentTrip({
    orderId,
    consignmentId,
    consignmentStatus,
    sellerManaged,
    candidates: links
      .filter((link) => link.trip)
      .map((link) => ({
        id: link.trip.id,
        status: link.trip.status,
        consignmentId,
        orderId,
      })),
  });
}
export function receiptTrip(
  order: AggregateOrder,
  cargo: SupplierConsignment | undefined,
): TripResolution {
  if (
    !cargo ||
    !isTripIdentity(order.orderId) ||
    !isTripIdentity(cargo.consignmentId)
  )
    return { state: 'INVALID' };
  if (cargo.sellerDispatch) return { state: 'SELLER_MANAGED' };
  const tripStatus =
    cargo.tripStatus ??
    order.journey?.find(
      (link) =>
        link.consignmentId === cargo.consignmentId &&
        link.trip?.id === cargo.tripId,
    )?.trip?.status;
  if (
    tripStatus &&
    !['IN_PROGRESS', 'DELIVERY_PENDING_CONFIRMATION'].includes(
      String(tripStatus).toUpperCase(),
    )
  )
    return { state: 'INVALID' };
  if (cargo.tripResolution) {
    const resolution = cargo.tripResolution;
    return resolution.state === 'RESOLVED' &&
      (!isTripIdentity(resolution.tripId) || resolution.tripId !== cargo.tripId)
      ? { state: 'INVALID' }
      : resolution;
  }
  if (order.journey)
    return projectedConsignmentTrip(
      order.orderId,
      cargo.consignmentId,
      cargo.backendStatus ?? cargo.status,
      order.journey,
    );
  // Older already-normalized records may carry an exact cargo trip ID, never an order-first trip.
  return isTripIdentity(cargo.tripId)
    ? { state: 'RESOLVED', tripId: cargo.tripId }
    : { state: 'MISSING' };
}
export const receiptAssignmentHelp =
  "Refresh this delivery's assignment. Its exact current trip is missing, ambiguous or no longer confirmed. Receipt actions are blocked; review current server state before retrying an earlier request.";

/** Private receipt state belongs to one immutable delivery resource revision. */
export function receiptOperationIdentity(
  order: AggregateOrder,
  cargo: SupplierConsignment,
): string {
  return JSON.stringify([
    order.orderId,
    receiptTrip(order, cargo),
    cargo.consignmentId,
    cargo.version ?? null,
    cargo.tripId ?? null,
    cargo.tripResolution?.state ?? null,
    cargo.backendStatus ?? cargo.status,
    cargo.sellerDispatch?.id ?? null,
    cargo.sellerDispatch?.status ?? null,
  ]);
}
