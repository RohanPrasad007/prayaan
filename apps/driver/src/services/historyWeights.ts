import type { QuantityRecord } from '@/src/models/evidence';
import { weightKg } from './weightMeasurement';

/** Never substitute a packing allowance, another cargo or an assumed delivery. */
export function historyWeights(
  records: QuantityRecord[],
  consignmentId: string,
) {
  const measured = (stage: 'pickup' | 'delivery') => {
    const record = records.find(
      (item) =>
        item.consignmentId === consignmentId &&
        item.stage === stage &&
        item.syncStatus === 'confirmed',
    );
    if (!record) return undefined;
    try {
      return weightKg(record.measuredQuantity, record.unit);
    } catch {
      return undefined;
    }
  };
  const pickup = measured('pickup'),
    delivery = measured('delivery');
  return {
    pickup,
    delivery,
    variance:
      pickup === undefined || delivery === undefined
        ? undefined
        : delivery - pickup,
  };
}
