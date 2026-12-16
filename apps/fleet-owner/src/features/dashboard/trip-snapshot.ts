import { httpClient } from '@/api/client/httpClient';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';

type Stop = {
  id: string;
  sequence: number;
  kind: string;
  address: Record<string, unknown>;
};
export type TripSnapshot = {
  id: string;
  owner_business_id: string;
  status: string;
  version: number;
  stops: Stop[];
  consignments: { id: string; status: string }[];
  events: { kind: string; details?: { stopId?: string } }[];
};
/** Conservative display only. Complex/ambiguous route progress stays unknown. */
export function nextDashboardStop(trip: TripSnapshot): Stop | null {
  if (
    trip.stops.some((s) => !s || typeof s !== 'object') ||
    trip.events.some((e) => !e || typeof e.kind !== 'string') ||
    trip.consignments.some((c) => !c || typeof c.status !== 'string')
  )
    return null;
  const stops = [...trip.stops].sort((a, b) => a.sequence - b.sequence);
  if (
    !stops.length ||
    stops.some(
      (s, i) =>
        s.sequence !== i ||
        !s.id ||
        !['PICKUP', 'DROP', 'WAYPOINT'].includes(s.kind) ||
        !s.address ||
        typeof s.address !== 'object',
    )
  )
    return null;
  if (['DELIVERED', 'CANCELLED'].includes(trip.status)) return null;
  if (
    stops.length === 2 &&
    trip.consignments.length === 1 &&
    stops[0]?.kind === 'PICKUP' &&
    stops[1]?.kind === 'DROP'
  ) {
    if (
      trip.events.some((e) => e.kind === 'TRIP_STARTED') &&
      ['IN_TRANSIT', 'DELIVERY_PENDING_CONFIRMATION'].includes(
        trip.consignments[0].status,
      )
    )
      return stops[1];
    if (
      ['PLANNED', 'ASSIGNED', 'ACKNOWLEDGED'].includes(trip.status) &&
      trip.consignments[0].status === 'ASSIGNED'
    )
      return stops[0];
  }
  const completed = new Set(
    trip.events
      .filter((e) => e.kind === 'POOL_STOP_COMPLETED')
      .map((e) => e.details?.stopId),
  );
  // Only an explicit contiguous completed prefix establishes a pooled next stop.
  if (!completed.has(stops[0]?.id)) return null;
  const next = stops.find((s) => !completed.has(s.id));
  if (next && stops.slice(next.sequence + 1).some((s) => completed.has(s.id)))
    return null;
  return next ?? null;
}
export function stopAddress(stop: Stop): string | null {
  for (const key of [
    'locationName',
    'label',
    'address',
    'addressLine',
    'address_line',
  ]) {
    const value = stop.address[key];
    if (typeof value === 'string' && value.trim()) return value;
  }
  return null;
}
export async function loadDashboardTrip(tripId: string, businessId: string) {
  const result = await httpClient.get<TripSnapshot>(
    `/api/v1/trips/${encodeURIComponent(tripId)}`,
  );
  if (
    apiOwnerRepository.getActiveBusinessId() !== businessId ||
    result.id !== tripId ||
    result.owner_business_id !== businessId ||
    !Array.isArray(result.stops) ||
    !Array.isArray(result.events) ||
    !Array.isArray(result.consignments) ||
    result.stops.some((s) => !s || typeof s !== 'object') ||
    result.events.some((e) => !e || typeof e.kind !== 'string') ||
    result.consignments.some((c) => !c || typeof c.status !== 'string')
  )
    throw new Error('Invalid trip scope or response');
  return result;
}
export type TripLocation = {
  tripId: string;
  stale: boolean;
  latest: { captured_at: string } | null;
};
export async function loadDashboardGps(tripId: string, businessId: string) {
  const result = await httpClient.get<TripLocation>(
    `/api/v1/trips/${encodeURIComponent(tripId)}/location`,
  );
  if (
    apiOwnerRepository.getActiveBusinessId() !== businessId ||
    result.tripId !== tripId ||
    typeof result.stale !== 'boolean'
  )
    throw new Error('Invalid location scope or response');
  return result;
}
