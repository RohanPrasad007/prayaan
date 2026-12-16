import { historyWeights } from './historyWeights';
import type { QuantityRecord } from '@/src/models/evidence';
const row = (
  stage: 'pickup' | 'delivery',
  measuredQuantity: number,
  extra = {},
) =>
  ({
    stage,
    measuredQuantity,
    unit: 'KG',
    consignmentId: 'cargo',
    syncStatus: 'confirmed',
    ...extra,
  }) as QuantityRecord;
it('does not invent a missing pickup, delivery or exact variance', () => {
  expect(historyWeights([], 'cargo')).toEqual({
    pickup: undefined,
    delivery: undefined,
    variance: undefined,
  });
  expect(historyWeights([row('pickup', 1020)], 'cargo')).toEqual({
    pickup: 1020,
    delivery: undefined,
    variance: undefined,
  });
});
it('preserves actual zero and normalizes scale units independently of purchased units', () => {
  expect(
    historyWeights(
      [row('pickup', 1.02, { unit: 'MT' }), row('delivery', 0)],
      'cargo',
    ),
  ).toEqual({ pickup: 1020, delivery: 0, variance: -1020 });
});
it('never borrows another consignment, a local draft or commercial BAG quantities as scale readings', () => {
  expect(
    historyWeights(
      [
        row('pickup', 100, { consignmentId: 'other' }),
        row('delivery', 100, { syncStatus: 'local' }),
        row('pickup', 20, { unit: 'BAG' }),
      ],
      'cargo',
    ),
  ).toEqual({ pickup: undefined, delivery: undefined, variance: undefined });
});
