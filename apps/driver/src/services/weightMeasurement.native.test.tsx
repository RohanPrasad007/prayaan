import {
  isProfileAllowance,
  measuredKg,
  weightKg,
  weightAssessmentLabel,
} from './weightMeasurement';
it('preserves gram precision and validates matching net/gross/tare', () => {
  expect(measuredKg('100.125', '110.125', '10')).toEqual({
    actualWeightKg: 100.125,
    grossWeightKg: 110.125,
    tareWeightKg: 10,
  });
  expect(measuredKg('0')).toEqual({ actualWeightKg: 0 });
  for (const args of [
    ['', '', ''],
    ['100.1234', '', ''],
    ['-1', '', ''],
    ['100', '110', ''],
    ['100', '110', '9'],
    ['1', '0', '1'],
    ['1kg', '', ''],
  ])
    expect(() => measuredKg(...(args as [string, string, string]))).toThrow();
});
it('converts mass units only and does not invent tolerance from client variance', () => {
  expect(weightKg(1.250125, 'MT')).toBe(1250.125);
  expect(weightKg(100.125, 'KG')).toBe(100.125);
  expect(() => weightKg(12, 'BAGS')).toThrow();
  expect(() => weightKg(NaN, 'KG')).toThrow();
  expect(weightAssessmentLabel()).toContain('No tolerance is assumed');
  expect(
    weightAssessmentLabel({
      classification: 'ABOVE',
      policyVersion: 3,
      deltaKg: -2.001,
      deltaPercent: -2.001,
    }),
  ).toContain('Policy v3');
});

it('distinguishes confirmed profile allowances from measured facts and does not label them a shortage', () => {
  expect(isProfileAllowance('SELLER_PROFILE_CONFIRMED')).toBe(true);
  expect(isProfileAllowance('SELLER_SHIPMENT_PACKING_CONFIRMED')).toBe(true);
  expect(isProfileAllowance('SELLER_CONFIRMED')).toBe(false);
  expect(
    weightAssessmentLabel({ classification: 'NO_BASELINE', deltaKg: -20 }),
  ).toContain('not measured shortages');
  expect(
    weightAssessmentLabel({ classification: 'NO_BASELINE', deltaKg: -20 }),
  ).not.toContain('Variance -20');
});

it('explains accepted first pickup without declaring an exact match to a planning allowance', () => {
  const label = weightAssessmentLabel({
    classification: 'NO_BASELINE',
    baselineKind: 'PROFILE_ALLOWANCE',
    firstMeasurementAccepted: true,
    deltaKg: -20,
  });
  expect(label).toContain('First pickup scale measurement recorded');
  expect(label).toContain('reference for delivery');
  expect(label).not.toContain('Fleet review is required');
  expect(label).not.toContain('EXACT');
});
it('explains review when measured weight exceeds reserved allowance', () => {
  expect(
    weightAssessmentLabel({
      classification: 'NO_BASELINE',
      baselineKind: 'PROFILE_ALLOWANCE',
      deltaKg: 1,
    }),
  ).toContain('exceeds the reserved packing allowance');
});
