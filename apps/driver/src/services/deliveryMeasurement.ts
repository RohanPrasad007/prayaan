import type { IEvidenceRepository } from '@/src/repositories/interfaces/IEvidenceRepository';
export async function loadDeliveryMeasurement(
  repository: Pick<IEvidenceRepository, 'getQuantitiesByTrip'>,
  tripId: string,
  consignmentId: string,
) {
  const [pickup, delivery] = await Promise.all([
    repository.getQuantitiesByTrip(tripId, 'pickup'),
    repository.getQuantitiesByTrip(tripId, 'delivery'),
  ]);
  if (!pickup.success)
    throw new Error(
      `Could not refresh loaded measurement: ${pickup.error.message}`,
    );
  if (!delivery.success)
    throw new Error(
      `Could not refresh delivered measurement: ${delivery.error.message}`,
    );
  const loaded = pickup.data.find(
    (q) => q.consignmentId === consignmentId && q.syncStatus === 'confirmed',
  );
  if (!loaded)
    throw new Error(
      'A server-confirmed loaded measurement is required. Refresh this consignment before delivery.',
    );
  const unloaded = delivery.data.find(
    (q) => q.consignmentId === consignmentId && q.syncStatus === 'confirmed',
  );
  return { loaded, unloaded };
}
