import {
  measurementReview,
  measurementReviewMessage,
} from './measurementReview';
const manifest = {
  items: [
    {
      orderItemId: 'rice',
      label: 'Rice',
      unitCode: 'KG',
      orderedQuantity: '1000',
      loadedQuantity: '1000',
    },
  ],
} as any;
it('distinguishes an item shortage from an exact scale weight and package count', () => {
  const result = measurementReview({
    manifest,
    stage: 'delivery',
    items: [{ orderItemId: 'rice', actualQuantity: 100 }],
    weightKg: 1020,
    baselineWeightKg: 1020,
    packages: 20,
    baselinePackages: 20,
  });
  expect(result.differences).toEqual([
    'Rice: loaded 1,000 KG → delivered 100 KG (difference -900 KG)',
  ]);
  expect(result.summary).toContain(
    'Cargo weight for this order: 1,020 kg; loaded reference 1,020 kg',
  );
  expect(measurementReviewMessage(result.differences)).toContain(
    'Fleet review',
  );
});
it('compares pickup to ordered counts, including zero and mixed units without adding their weights', () => {
  const mixed = {
    items: [
      ...manifest.items,
      {
        orderItemId: 'oil',
        label: 'Oil',
        unitCode: 'LITRE',
        orderedQuantity: '2.5000',
        loadedQuantity: null,
      },
    ],
  } as any;
  const result = measurementReview({
    manifest: mixed,
    stage: 'pickup',
    items: [
      { orderItemId: 'rice', actualQuantity: 1000 },
      { orderItemId: 'oil', actualQuantity: 0 },
    ],
    weightKg: 1020,
    baselineWeightKg: 1020,
    packages: 19,
    baselinePackages: 20,
  });
  expect(result.differences).toEqual([
    'Oil: ordered 2.5 LITRE → loaded 0 LITRE (difference -2.5 LITRE)',
    'Packages: 19; ordered reference 20',
  ]);
});
it('does not report a discrepancy for fully matching counts, scale and packages', () => {
  expect(
    measurementReview({
      manifest,
      stage: 'pickup',
      items: [{ orderItemId: 'rice', actualQuantity: 1000 }],
      weightKg: 1020,
      baselineWeightKg: 1020,
      packages: 20,
      baselinePackages: 20,
    }).differences,
  ).toEqual([]);
});
