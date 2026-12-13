import {
  loadItemManifest,
  measurementItems,
  measurementNote,
  restoreItemCounts,
  itemQuantity,
} from './loadManifest';
import { mobileApi } from './api/apiClient';
jest.mock('./api/apiClient', () => ({ mobileApi: { get: jest.fn() } }));
const a = '550e8400-e29b-41d4-a716-446655440001',
  b = '550e8400-e29b-41d4-a716-446655440002';
const cargo = {
  consignmentId: 'cargo',
  consignmentRef: 'CON-1',
  sellerBusinessId: 'seller',
  loadStatus: null,
  items: [
    {
      orderItemId: a,
      label: 'Rice',
      unitCode: 'KG',
      orderedQuantity: '2.5000',
      loadedQuantity: '2.2500',
    },
    {
      orderItemId: b,
      label: 'Oil',
      unitCode: 'LITRE',
      orderedQuantity: '1.0000',
      loadedQuantity: '0.7500',
    },
  ],
};
beforeEach(() => {
  jest.clearAllMocks();
  (mobileApi.get as jest.Mock).mockResolvedValue({
    tripId: 'trip',
    quantityPrecision: '0.0001',
    consignments: [cargo, { ...cargo, consignmentId: 'another', items: [] }],
  });
});
it('selects only the requested seller consignment and keeps mixed units and precise baselines', async () => {
  expect(await loadItemManifest('trip', 'cargo', 'delivery')).toEqual(cargo);
  expect(restoreItemCounts(cargo)).toEqual({ [a]: '', [b]: '' });
  expect(measurementItems(cargo, { [a]: '2.1234', [b]: '0' })).toEqual([
    { orderItemId: a, actualQuantity: 2.1234 },
    { orderItemId: b, actualQuantity: 0 },
  ]);
});
it.each(['', '-1', '1.00001', 'NaN', 'Infinity', '1e3', '1,000'])(
  'rejects invalid quantity %s',
  (value) => expect(() => itemQuantity(value)).toThrow(),
);
it('does not manufacture missing/foreign/duplicate lines or a delivery baseline', async () => {
  expect(() => measurementItems(cargo, { [a]: '1' })).toThrow(
    'every manifest item',
  );
  expect(() => measurementItems(cargo, { [a]: '1', other: '2' })).toThrow(
    'every manifest item',
  );
  (mobileApi.get as jest.Mock).mockResolvedValue({
    tripId: 'trip',
    quantityPrecision: '0.0001',
    consignments: [
      { ...cargo, items: [{ ...cargo.items[0], loadedQuantity: null }] },
    ],
  });
  await expect(loadItemManifest('trip', 'cargo', 'delivery')).rejects.toThrow(
    'confirmed LOAD',
  );
  (mobileApi.get as jest.Mock).mockResolvedValue({
    tripId: 'wrong',
    quantityPrecision: '0.0001',
    consignments: [cargo],
  });
  await expect(loadItemManifest('trip', 'cargo', 'pickup')).rejects.toThrow(
    'match this trip',
  );
  (mobileApi.get as jest.Mock).mockResolvedValue({
    tripId: 'trip',
    quantityPrecision: '0.0001',
    consignments: [{ ...cargo, items: [cargo.items[0], cargo.items[0]] }],
  });
  await expect(loadItemManifest('trip', 'cargo', 'pickup')).rejects.toThrow(
    'complete item manifest',
  );
});
it('restores recorded actuals and rejects incomplete server readback', () => {
  const record: any = {
    items: [
      { orderItemId: a, actualQuantity: 2.1234 },
      { orderItemId: b, actualQuantity: 0 },
    ],
  };
  expect(restoreItemCounts(cargo, record)).toEqual({ [a]: '2.1234', [b]: '0' });
  expect(() =>
    restoreItemCounts(cargo, { ...record, items: [record.items[0]] }),
  ).toThrow('Recorded item counts');
  expect(measurementNote('  Seal broken on arrival  ')).toBe(
    'Seal broken on arrival',
  );
  expect(measurementNote(' ')).toBeUndefined();
  expect(() => measurementNote('ab')).toThrow('3–1000');
  expect(() => measurementNote('x'.repeat(1001))).toThrow('3–1000');
});
it('propagates authorization/read failures instead of reusing an earlier manifest', async () => {
  await loadItemManifest('trip', 'cargo', 'pickup');
  (mobileApi.get as jest.Mock).mockRejectedValue(
    new Error('TRIP_ACCESS_DENIED'),
  );
  await expect(loadItemManifest('trip', 'cargo', 'pickup')).rejects.toThrow(
    'TRIP_ACCESS_DENIED',
  );
});
