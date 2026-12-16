import { expect, it } from 'vitest';
import type { VendorCheckoutFreightPreview } from '@vt/api-contract';
import { checkoutPreviewState, checkoutRecovery } from './preview-state';
const now = Date.parse('2026-12-14T05:00:00Z');
const preview = {
  buyerBusinessId: 'buyer',
  observedAt: '2026-12-14T04:59:00Z',
  expiresInSeconds: 300,
} as VendorCheckoutFreightPreview;
it('does not display expired, unknown-time or wrong-business quotes as current', () => {
  expect(checkoutPreviewState(preview, 'buyer', false, false, now)).toBe(
    'ready',
  );
  expect(
    checkoutPreviewState(preview, 'buyer', false, false, now + 240000),
  ).toBe('expired');
  expect(
    checkoutPreviewState(
      { ...preview, observedAt: 'invalid' },
      'buyer',
      false,
      false,
      now,
    ),
  ).toBe('expired');
  expect(checkoutPreviewState(preview, 'other', false, false, now)).toBe(
    'scope_mismatch',
  );
});
it('distinguishes missing, refreshing and failed data even when a cached quote remains', () => {
  expect(checkoutPreviewState(undefined, 'buyer', false, false, now)).toBe(
    'missing',
  );
  expect(checkoutPreviewState(preview, 'buyer', true, false, now)).toBe(
    'refreshing',
  );
  expect(checkoutPreviewState(preview, 'buyer', false, true, now)).toBe(
    'unavailable',
  );
});
it('names the actor for packing and road-provider recovery without changing a booked gate automatically', () => {
  expect(checkoutRecovery('Packing profile unavailable')).toMatch(/^Seller:/);
  expect(checkoutRecovery('ROUTE_GEOMETRY_UNAVAILABLE')).toMatch(/Support/);
  expect(checkoutRecovery('Request failed')).toMatch(/^Buyer:/);
});
