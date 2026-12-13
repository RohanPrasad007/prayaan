import { expect, it } from 'vitest';
import { toBackendUnit, toUIUnit } from './unit-adapter';

it('preserves distinct weight and packaging units in API requests', () => {
  expect(toBackendUnit('Quintal')).toBe('QUINTAL');
  expect(toBackendUnit('MT')).toBe('MT');
  expect(toBackendUnit('Bag')).toBe('BAG');
  expect(toBackendUnit('Box')).toBe('BOX');
  expect(toBackendUnit('Carton')).toBe('CARTON');
});

it('rejects an unsupported unit instead of silently changing its meaning', () => {
  expect(() => toBackendUnit('Dozen')).toThrow('Unsupported listing unit');
  expect(() => toBackendUnit(undefined)).toThrow('Unsupported listing unit');
});

it('displays the API unit without replacing it with an unrelated unit', () => {
  expect(toUIUnit('QUINTAL')).toBe('Quintal');
  expect(toUIUnit('LITRE')).toBe('Litre');
  expect(toUIUnit('BAG')).toBe('Bag');
});
