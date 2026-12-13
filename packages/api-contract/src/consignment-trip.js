const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isTripIdentity = (value) =>
  typeof value === 'string' && uuid.test(value);
const active = new Set([
  'PLANNED',
  'AWAITING_ACK',
  'ACKNOWLEDGED',
  'IN_PROGRESS',
  'IN_TRANSIT',
  'DELIVERY_PENDING_CONFIRMATION',
]);
const terminal = new Set(['DELIVERED', 'COMPLETED']);
/** Current links only. Row order, timestamps and another cargo never select a trip. */
export function resolveConsignmentTrip({
  orderId,
  consignmentId,
  consignmentStatus,
  candidates,
  sellerManaged = false,
}) {
  if (!isTripIdentity(orderId) || !isTripIdentity(consignmentId))
    return { state: 'INVALID' };
  if (sellerManaged) return { state: 'SELLER_MANAGED' };
  const trips = new Map();
  for (const candidate of candidates) {
    if (
      candidate.orderId !== orderId ||
      candidate.consignmentId !== consignmentId ||
      !isTripIdentity(candidate.id)
    )
      return { state: 'INVALID' };
    const status = String(candidate.status ?? '').toUpperCase();
    if (!active.has(status) && !terminal.has(status) && status !== 'CANCELLED')
      return { state: 'INVALID' };
    if (trips.has(candidate.id) && trips.get(candidate.id) !== status)
      return { state: 'INVALID' };
    trips.set(candidate.id, status);
  }
  const operational = [...trips].filter(([, status]) => active.has(status));
  if (operational.length > 1) return { state: 'AMBIGUOUS' };
  if (operational.length === 1)
    return { state: 'RESOLVED', tripId: operational[0][0] };
  if (String(consignmentStatus ?? '').toUpperCase() === 'DELIVERED') {
    const completed = [...trips].filter(([, status]) => terminal.has(status));
    if (completed.length > 1) return { state: 'AMBIGUOUS' };
    if (completed.length === 1)
      return { state: 'RESOLVED', tripId: completed[0][0] };
  }
  return { state: 'MISSING' };
}
/** Assignment history is not current state. Never guess between live versions. */
export function resolveTripAssignment(tripId, tripStatus, rows) {
  const unavailable = { state: 'UNAVAILABLE', assignment: null };
  if (!isTripIdentity(tripId) || !Array.isArray(rows)) return unavailable;
  if (tripStatus === 'CANCELLED')
    return { state: 'CANCELLED', assignment: null };
  if (!active.has(tripStatus) && !terminal.has(tripStatus)) return unavailable;
  const known = [
    'PENDING_ACK',
    'ACKNOWLEDGED',
    'COMPLETED',
    'CANCELLED',
    'REPLACED',
    'REJECTED',
  ];
  if (
    rows.some(
      (r) =>
        !r ||
        r.trip_id !== tripId ||
        !isTripIdentity(r.id) ||
        !isTripIdentity(r.driver_id) ||
        !isTripIdentity(r.vehicle_id) ||
        !known.includes(r.status),
    )
  )
    return unavailable;
  const unique = new Map();
  for (const row of rows) {
    const prior = unique.get(row.id);
    if (prior && JSON.stringify(prior) !== JSON.stringify(row))
      return unavailable;
    unique.set(row.id, row);
  }
  const completed = ['COMPLETED', 'DELIVERED'].includes(tripStatus);
  const candidates = [...unique.values()].filter((r) =>
    completed
      ? r.status === 'COMPLETED'
      : ['PENDING_ACK', 'ACKNOWLEDGED'].includes(r.status),
  );
  if (candidates.length > 1) return { state: 'AMBIGUOUS', assignment: null };
  if (!candidates.length)
    return completed || rows.some((r) => r.status === 'COMPLETED')
      ? unavailable
      : { state: rows.length ? 'CANCELLED' : 'UNASSIGNED', assignment: null };
  const assignment = candidates[0];
  return { state: assignment.status, assignment };
}
