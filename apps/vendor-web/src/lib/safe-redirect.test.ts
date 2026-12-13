import { expect, it } from 'vitest';
import { safeVendorRedirect } from './safe-redirect';
it.each([
  null,
  '/',
  '//elsewhere.test',
  '/\\elsewhere.test',
  'https://elsewhere.test',
  '/login',
  '/onboarding',
])('rejects external or looping post-login target %s', (value) => {
  expect(safeVendorRedirect(value)).toBe('/dashboard');
});
it('preserves an internal protected deep link', () => {
  expect(safeVendorRedirect('/orders/order-id?tab=documents#receipt')).toBe(
    '/orders/order-id?tab=documents#receipt',
  );
});
