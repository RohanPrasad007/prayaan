import { splitWeightAssessment } from './split-delivery.js';
import { expect, it } from 'vitest';
import {
  splitDecimal,
  splitPlanSchema,
  splitRemainingCargo,
  splitUnits,
  validateSplitAllocations,
} from './split-delivery.js';

const item = '00000000-0000-4000-8000-000000000001';
const drop = (
  index: number,
  quantity: string,
  weight = '50.000',
  packages = 5,
) => ({
  location: {
    locationId: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    version: 1,
  },
  plannedWeightKg: weight,
  plannedVolumeM3: '0.500000',
  plannedPackageCount: packages,
  items: [{ orderItemId: item, quantity }],
});
const cargo = {
  weightKg: '100.000',
  volumeM3: '1.000000',
  packageCount: 10,
  items: [{ orderItemId: item, quantity: '100.0000' }],
};
it('retains exact decimal quantity arithmetic beyond floating-point integer precision', () => {
  const original = '99999999999999.9999';
  expect(splitDecimal(splitUnits(original, 4), 4)).toBe(original);
  expect(splitUnits('0.0001', 4) + splitUnits('99.9999', 4)).toBe(
    splitUnits('100', 4),
  );
});
it.each(['-1', 'NaN', '1e2', '1.00001', ' 1', '0x10', '100000000000000'])(
  'rejects invalid item precision or magnitude: %s',
  (value) => {
    expect(() => splitUnits(value, 4)).toThrow();
  },
);
it('requires explicit full allocations at distinct versioned gates, without inventing a remainder', () => {
  expect(() =>
    validateSplitAllocations([drop(2, '40'), drop(3, '60')], cargo),
  ).not.toThrow();
  expect(() =>
    validateSplitAllocations([drop(2, '40'), drop(3, '59.9999')], cargo),
  ).toThrow(/total/);
  expect(() =>
    validateSplitAllocations([drop(2, '40'), drop(2, '60')], cargo),
  ).toThrow(/distinct/);
  expect(() =>
    validateSplitAllocations([drop(2, '40', '49'), drop(3, '60')], cargo),
  ).toThrow(/total/);
  expect(() =>
    validateSplitAllocations([drop(2, '40', '50', 4), drop(3, '60')], cargo),
  ).toThrow(/total/);
  expect(() =>
    validateSplitAllocations(
      [
        {
          ...drop(2, '40'),
          items: [{ orderItemId: 'foreign', quantity: '40' }],
        },
        drop(3, '60'),
      ],
      cargo,
    ),
  ).toThrow(/unique lines/);
});
it('tracks actual remaining cargo through successive drops and rejects an over-unload in any dimension', () => {
  const first = {
    weightKg: '40.000',
    packageCount: 4,
    items: [{ orderItemId: item, quantity: '40.0000' }],
  };
  const remaining = splitRemainingCargo(cargo, [first]);
  expect(remaining).toEqual({
    weightKg: '60.000',
    packageCount: 6,
    items: [{ orderItemId: item, quantity: '60.0000' }],
    empty: false,
  });
  expect(splitRemainingCargo(cargo, [first, remaining]).empty).toBe(true);
  for (const actual of [
    { ...cargo, weightKg: '100.001' },
    { ...cargo, packageCount: 11 },
    { ...cargo, items: [{ orderItemId: item, quantity: '100.0001' }] },
  ])
    expect(() => splitRemainingCargo(cargo, [actual])).toThrow(
      /actual remaining/,
    );
});
it('retains ordered-versus-loaded shortages instead of using an ordered amount as the unload baseline', () => {
  const loaded = {
    ...cargo,
    weightKg: '98.000',
    items: [{ orderItemId: item, quantity: '98.0000' }],
  };
  expect(splitRemainingCargo(loaded, []).items[0]!.quantity).toBe('98.0000');
  expect(() => splitRemainingCargo(loaded, [cargo])).toThrow(
    /actual remaining/,
  );
});
it('requires explicit Buyer approval, expected versions and physical per-stop totals', () => {
  const body = {
    expectedOrderVersion: 1,
    expectedConsignmentVersion: 2,
    expectedPlanVersion: 0,
    approved: true,
    drops: [drop(2, '40'), drop(3, '60')],
  };
  expect(splitPlanSchema.safeParse(body).success).toBe(true);
  expect(splitPlanSchema.safeParse({ ...body, approved: false }).success).toBe(
    false,
  );
  expect(
    splitPlanSchema.safeParse({
      ...body,
      drops: [{ ...drop(2, '40'), plannedPackageCount: 1.5 }, drop(3, '60')],
    }).success,
  ).toBe(false);
});

it('does not apply a whole-load tolerance to an invented per-gate loaded baseline', () => {
  expect(splitWeightAssessment('40.000', '39.999')).toEqual({
    deltaKg: '-0.001',
    deltaPercent: null,
    classification: 'UNCONFIGURED',
  });
  expect(
    splitWeightAssessment('99999999999.999', '99999999999.999').classification,
  ).toBe('EXACT');
});
