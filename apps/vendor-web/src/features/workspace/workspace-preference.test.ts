import { beforeEach, expect, it } from 'vitest';
import { readVendorMode, saveVendorMode } from './workspace-preference';
beforeEach(() => localStorage.clear());
it('scopes display mode to validated person and business', () => {
  saveVendorMode('a', 'business-a', 'SELLER', ['BUYER', 'SELLER']);
  expect(readVendorMode('a', 'business-a', ['BUYER', 'SELLER'])).toBe('SELLER');
  expect(readVendorMode('b', 'business-a', ['BUYER', 'SELLER'])).toBe('BUYER');
  expect(readVendorMode('a', 'business-b', ['BUYER', 'SELLER'])).toBe('BUYER');
});
it('cannot grant a missing capability or import an unscoped legacy preference', () => {
  localStorage.setItem('vt_active_workspace', 'supplier');
  localStorage.setItem(
    'vt_vendor_workspace_preference_v1',
    JSON.stringify({ state: { activeWorkspace: 'SELLER' }, version: 0 }),
  );
  expect(readVendorMode('a', 'business-a', ['BUYER', 'SELLER'])).toBe('BUYER');
  saveVendorMode('a', 'business-a', 'SELLER', ['BUYER']);
  expect(readVendorMode('a', 'business-a', ['BUYER'])).toBe('BUYER');
});
it('revalidates a remembered mode after capability revocation', () => {
  saveVendorMode('a', 'business-a', 'SELLER', ['BUYER', 'SELLER']);
  expect(readVendorMode('a', 'business-a', ['BUYER'])).toBe('BUYER');
  expect(readVendorMode('a', 'business-a', ['SELLER'])).toBe('SELLER');
});
