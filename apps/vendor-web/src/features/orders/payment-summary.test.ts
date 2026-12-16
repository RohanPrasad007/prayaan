import { expect, it } from 'vitest';
import { formatPaymentMinor } from './payment-summary';
it.each(['NaN', '-1', '1.5', '', 'Infinity'])(
  'treats malformed minor units %s as unavailable',
  (value) => {
    expect(formatPaymentMinor(value)).toBe('Unavailable');
  },
);
it('preserves exact paise and known zero without floating point conversion', () => {
  expect(formatPaymentMinor('0')).toBe('₹0');
  expect(formatPaymentMinor('1')).toBe('₹0.01');
  expect(formatPaymentMinor('900719925474099301')).toBe(
    '₹9,00,71,99,25,47,40,993.01',
  );
});
