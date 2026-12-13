import type { PickupReadiness } from './api/pickupReadiness';
import type { QuantityRecord } from '@/src/models';

// This client requires recorded measurements before asking the API to depart.
// The API remains the authority and can reject a stale readiness snapshot.
export function pickupDepartureDecision(
  readiness: PickupReadiness,
  records: QuantityRecord[],
): 'ready' | 'review' {
  if (readiness.canDepart !== true || !readiness.consignments.length)
    throw new Error(
      'Pickup is not ready for departure. Refresh seller handover, freight, cargo and duty checks.',
    );
  const loads = readiness.consignments.map(({ consignmentId }) => {
    const matches = records.filter(
      (record) =>
        record.tripId === readiness.tripId &&
        record.consignmentId === consignmentId &&
        record.stage === 'pickup' &&
        record.syncStatus === 'confirmed',
    );
    if (matches.length !== 1)
      throw new Error(
        'Record and sync the loading quantity for every trip consignment before departure. Open each consignment from Shipments.',
      );
    return matches[0];
  });
  return loads.some((record) => record.reviewRequired) ? 'review' : 'ready';
}
