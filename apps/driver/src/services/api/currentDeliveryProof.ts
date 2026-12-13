type PreparedEvent = {
  id: string;
  kind: string;
  created_at: string;
  details?: { kind?: string; consignmentId?: string; evidenceId?: string };
};
/** Match the server's submitted delivery, never upload/cache insertion order. */
export function currentDeliveryProof(
  trip: { id: string; consignments: { id: string }[]; events: PreparedEvent[] },
  tripId: string,
  consignmentId?: string,
) {
  const cargo = trip?.consignments;
  if (trip?.id !== tripId || !Array.isArray(cargo) || !cargo.length)
    throw new Error('Refresh this delivery before verifying its PIN.');
  if (!consignmentId && cargo.length !== 1)
    throw new Error('Select the exact delivery from Current Pooled Stops.');
  const id = consignmentId || cargo[0].id;
  if (!cargo.some((c) => c.id === id))
    throw new Error(
      'Selected delivery is not on this trip. Refresh its booked stops.',
    );
  const events = Array.isArray(trip.events) ? trip.events : [];
  const prepared = events.filter(
    (e) =>
      e.kind === 'POOL_STOP_PREPARED' &&
      e.details?.kind === 'DROP' &&
      e.details.consignmentId === id,
  );
  const candidates = prepared.length
    ? prepared
    : cargo.length === 1
      ? events.filter((e) => e.kind === 'DELIVERY_SUBMITTED')
      : [];
  if (candidates.some((e) => !Number.isFinite(Date.parse(e.created_at))))
    throw new Error('Refresh this delivery before verifying its PIN.');
  const latest = [...candidates].sort(
    (a, b) =>
      Date.parse(b.created_at) - Date.parse(a.created_at) ||
      b.id.localeCompare(a.id),
  )[0];
  if (!latest?.details?.evidenceId)
    throw new Error('Refresh this delivery before verifying its PIN.');
  return { consignmentId: id, evidenceId: latest.details.evidenceId };
}
