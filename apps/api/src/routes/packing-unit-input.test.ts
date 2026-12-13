import { expect, it } from 'vitest';
import {
  createPackingProfileSchema,
  updatePackingProfileSchema,
} from './packing-profile-schema.js';
const common = { unitsPerPack: '50', packageType: 'SACK', stackable: true };
const payload = {
  sellerBusinessId: '550e8400-e29b-41d4-a716-446655440001',
  name: 'Measured bag',
  saleUnitCode: 'KG',
};
const canonical = {
  ...common,
  lengthMm: 600,
  widthMm: 400,
  heightMm: 300,
  grossWeightGrams: 12500,
  maxStackHeightMm: 1200,
};
it.each([
  {
    dimensionUnit: 'm',
    length: '0.6',
    width: 0.4,
    height: '0.300',
    maxStackHeight: '1.2',
    weightUnit: 'kg',
    grossWeight: '12.5',
  },
  {
    dimensionUnit: 'cm',
    length: 60,
    width: '40',
    height: 30,
    maxStackHeight: 120,
    weightUnit: 'g',
    grossWeight: 12500,
  },
  {
    dimensionUnit: 'mm',
    length: 600,
    width: 400,
    height: 300,
    maxStackHeight: 1200,
    weightUnit: 'kg',
    grossWeight: 12.5,
  },
])(
  'normalizes explicit input exactly without changing the physical packing declaration %j',
  (measurements) => {
    expect(
      createPackingProfileSchema.parse({
        ...payload,
        declaration: { ...common, ...measurements },
      }).declaration,
    ).toEqual(canonical);
  },
);
it('preserves canonical callers for create and versioned update', () => {
  expect(
    createPackingProfileSchema.parse({ ...payload, declaration: canonical })
      .declaration,
  ).toEqual(canonical);
  expect(
    updatePackingProfileSchema.parse({
      expectedVersion: 2,
      declaration: canonical,
    }).declaration,
  ).toEqual(canonical);
});
it.each([
  { unitsPerPack: '0' },
  { unitsPerPack: 'invalid' },
  { length: '0.0001' },
  { grossWeight: '0.0001' },
  { length: 0 },
  { length: -1 },
  { length: Infinity },
  { length: '1e2' },
  { grossWeight: '1.0000001' },
  { length: 21 },
  { maxStackHeight: '0.1' },
  { stackable: false, maxStackHeight: 2 },
  { lengthMm: 600 },
  { weightUnit: 'TONNE' },
])(
  'rejects ambiguous, fractional canonical, invalid or out-of-range input %j',
  (overrides) => {
    const declaration = {
      ...common,
      length: 0.6,
      width: 0.4,
      height: 0.3,
      dimensionUnit: 'm',
      grossWeight: 12.5,
      weightUnit: 'kg',
      ...overrides,
    };
    expect(
      createPackingProfileSchema.safeParse({ ...payload, declaration }).success,
    ).toBe(false);
  },
);

it('rejects zero and malformed canonical units per pack as validation failures, without throwing out of safeParse', () => {
  for (const unitsPerPack of ['0', '0.0000', 'invalid'])
    expect(
      createPackingProfileSchema.safeParse({
        ...payload,
        declaration: { ...canonical, unitsPerPack },
      }).success,
    ).toBe(false);
});
