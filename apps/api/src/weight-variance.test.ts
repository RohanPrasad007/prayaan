import { assessRecordedWeight } from './weight-variance.js';
import { expect, it } from 'vitest';
import { assessWeightVariance } from './weight-variance.js';

it('uses exact gram comparisons at both sides of the policy boundary', () => {
  expect(assessWeightVariance(100, 98, 200)).toMatchObject({
    deltaKg: '-2.000',
    deltaPercent: '-2.00',
    classification: 'WITHIN',
  });
  expect(assessWeightVariance(100, 97.999, 200).classification).toBe('ABOVE');
  expect(assessWeightVariance(100, 102, 200).classification).toBe('WITHIN');
  expect(assessWeightVariance(100, 102.001, 200).classification).toBe('ABOVE');
});

it('does not infer a tolerance or percentage from missing policy or zero baseline', () => {
  expect(assessWeightVariance(100, 99, null).classification).toBe(
    'UNCONFIGURED',
  );
  expect(assessWeightVariance(100, 100, null).classification).toBe('EXACT');
  expect(assessWeightVariance(0, 5, 200)).toMatchObject({
    deltaPercent: null,
    classification: 'NO_BASELINE',
  });
});

it('rejects fractions below scale precision and invalid policy values', () => {
  expect(() => assessWeightVariance(100, 99.9999, 200)).toThrow();
  expect(() => assessWeightVariance(100, 99, -1)).toThrow();
});

it('never treats a profile allowance as a measured shortage or exact tolerance baseline', () => {
  expect(
    assessRecordedWeight(120, 100, 1000, 'PROFILE_ALLOWANCE'),
  ).toMatchObject({ classification: 'NO_BASELINE', deltaPercent: null });
  expect(
    assessRecordedWeight(120, 120, 1000, 'PROFILE_ALLOWANCE').classification,
  ).toBe('NO_BASELINE');
  expect(assessRecordedWeight(100, 90, 100, 'LOADED').classification).toBe(
    'ABOVE',
  );
});
