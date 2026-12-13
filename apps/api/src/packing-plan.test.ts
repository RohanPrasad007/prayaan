import { describe, expect, it } from 'vitest';
import { calculatePackingPlan, type PackingLine } from './packing-plan.js';

const carton = (overrides: Partial<PackingLine> = {}): PackingLine => ({
  quantity: '20',
  unitsPerPack: '1',
  lengthMm: 1000,
  widthMm: 600,
  heightMm: 400,
  grossWeightGrams: 12_000,
  stackable: true,
  packageType: 'carton',
  ...overrides,
});

describe('packing plan totals', () => {
  it('calculates physical weight and outer volume for twenty cartons', () => {
    const plan = calculatePackingPlan([carton()]);
    expect(plan).toMatchObject({
      packageCount: 20,
      grossWeightKgUpperBound: '240.000',
      volumeM3: '4.8000',
      nonStackableFloorM2: '0.000000',
      hasPartialPack: false,
      finalPackedMeasurementRequired: false,
    });
  });

  it('counts a partial pack as a full outer package and flags its weight as an upper bound', () => {
    const plan = calculatePackingPlan([
      carton({ quantity: '2.5000', unitsPerPack: '1', stackable: false }),
    ]);
    expect(plan).toMatchObject({
      packageCount: 3,
      grossWeightKgUpperBound: '36.000',
      volumeM3: '0.7200',
      nonStackableFloorM2: '1.800000',
      hasPartialPack: true,
    });
    expect(plan.lines[0]?.partialPack).toBe(true);
  });

  it('adds mixed handling units without inventing nested pallet volume', () => {
    const plan = calculatePackingPlan([
      carton({ quantity: '1' }),
      carton({
        quantity: '2',
        lengthMm: 500,
        widthMm: 400,
        heightMm: 300,
        grossWeightGrams: 5000,
      }),
    ]);
    expect(plan).toMatchObject({
      packageCount: 3,
      grossWeightKgUpperBound: '22.000',
      volumeM3: '0.3600',
    });
  });

  it.each([
    carton({ quantity: '0' }),
    carton({ unitsPerPack: '0' }),
    carton({ lengthMm: 0 }),
    carton({ quantity: '1.00001' }),
  ])('rejects missing or invalid physical declarations', (line) => {
    expect(() => calculatePackingPlan([line])).toThrow();
  });
});
