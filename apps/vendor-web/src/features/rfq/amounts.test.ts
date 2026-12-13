import { expect, it } from 'vitest';
import { rfqLineMinor, rfqInputLineMinor, rfqMoney } from './amounts';
it('rounds each decimal-quantity line half-up to paise before summing', () => {
  expect(rfqInputLineMinor(1.01, 2.5)).toBe('253');
  expect(rfqInputLineMinor(0.01, 0.5)).toBe('1');
  const total = [0.5, 0.5].reduce(
    (sum) => sum + BigInt(rfqInputLineMinor(0.01, 0.5)),
    0n,
  );
  expect(rfqMoney(total.toString())).toBe('₹0.02');
});
it.each([
  [0, 1],
  [1.001, 1],
  [1, 0],
  [1, 0.12345],
  [1, Infinity],
])('rejects unsupported price/quantity %s/%s', (price, quantity) => {
  expect(() => rfqInputLineMinor(price, quantity)).toThrow();
});
it('keeps large minor-unit totals exact through Indian grouping and formatting', () => {
  expect(rfqLineMinor('9007199254740991', 1000000000)).toBe(
    '9007199254740991000000000',
  );
  expect(rfqMoney('900719925474099101')).toBe('₹9,00,71,99,25,47,40,991.01');
});
