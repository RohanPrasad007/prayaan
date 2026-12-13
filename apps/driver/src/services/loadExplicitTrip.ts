import type { ITripRepository } from '@/src/repositories/interfaces/ITripRepository';
// Explicit links must fail visibly rather than silently opening another trip.
export async function loadExplicitTrip(
  tripId: string | undefined,
  consignmentId: string | undefined,
  repository: Pick<ITripRepository, 'getTripById'>,
) {
  if (!tripId) {
    if (consignmentId)
      throw new Error('Selected consignment has no trip link.');
    return null;
  }
  const result = await repository.getTripById(tripId);
  if (!result.success) throw new Error(result.error.message);
  const trip = result.data;
  if (!trip || trip.tripId !== tripId)
    throw new Error('Selected trip is unavailable.');
  if (consignmentId && !trip.consignments?.some((c) => c.id === consignmentId))
    throw new Error('Selected consignment is not on this trip.');
  return trip;
}
