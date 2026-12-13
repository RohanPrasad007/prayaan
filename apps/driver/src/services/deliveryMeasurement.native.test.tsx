import { loadDeliveryMeasurement } from './deliveryMeasurement';
import { createError, createSuccess } from '@/src/models/common';
const loaded = {
  quantityRecordId: 'load',
  tripId: 'trip',
  stage: 'pickup' as const,
  itemId: 'consignment',
  consignmentId: 'consignment',
  packageCount: 20,
  measuredQuantity: 100,
  unit: 'KG',
  syncStatus: 'confirmed' as const,
  capturedAt: '2026-12-08',
};
it('restores actual unloaded packages and measurement rather than manifest defaults', async () => {
  const unloaded = {
    ...loaded,
    stage: 'delivery' as const,
    packageCount: 18,
    measuredQuantity: 99,
    grossWeightKg: 109,
    tareWeightKg: 10,
  };
  const getQuantitiesByTrip = jest
    .fn()
    .mockResolvedValueOnce(createSuccess([loaded]))
    .mockResolvedValueOnce(createSuccess([unloaded]));
  expect(
    await loadDeliveryMeasurement(
      { getQuantitiesByTrip },
      'trip',
      'consignment',
    ),
  ).toEqual({ loaded, unloaded });
});
it.each(['pickup', 'delivery'])(
  'does not use a planned baseline when %s read fails',
  async (stage) => {
    const getQuantitiesByTrip = jest.fn(async (_: string, s?: string) =>
      s === stage
        ? createError<(typeof loaded)[]>('OFFLINE', 'Reconnect')
        : createSuccess([loaded]),
    );
    await expect(
      loadDeliveryMeasurement({ getQuantitiesByTrip }, 'trip', 'consignment'),
    ).rejects.toThrow('Reconnect');
  },
);
it('rejects another consignment or an unconfirmed loaded baseline', async () => {
  const getQuantitiesByTrip = jest.fn(async () =>
    createSuccess([{ ...loaded, syncStatus: 'local' as const }]),
  );
  await expect(
    loadDeliveryMeasurement({ getQuantitiesByTrip }, 'trip', 'consignment'),
  ).rejects.toThrow('server-confirmed');
  await expect(
    loadDeliveryMeasurement({ getQuantitiesByTrip }, 'trip', 'other'),
  ).rejects.toThrow('server-confirmed');
});
