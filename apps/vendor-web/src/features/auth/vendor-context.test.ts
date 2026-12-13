import { afterEach, expect, it, vi } from 'vitest';
import {
  loadVendorContext,
  parseVendorContext,
  rememberedVendor,
  saveVendorPreference,
} from './vendor-context';
const mocks = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock('@/lib/api-client', () => ({ vtFetch: mocks.fetch }));
const businessId = '11111111-1111-4111-8111-111111111111';
const business = {
  businessId,
  businessName: 'Actual vendor',
  capabilities: ['BUYER'],
};
const ready = {
  app: 'vendor',
  userId: 'user-a',
  displayName: null,
  state: 'READY',
  context: business,
  choices: [],
};
afterEach(() => {
  localStorage.clear();
  vi.resetAllMocks();
});
it('accepts Buyer-only and Seller-only projections without guessing another capability', () => {
  for (const capability of ['BUYER', 'SELLER'])
    expect(
      parseVendorContext(
        { ...ready, context: { ...business, capabilities: [capability] } },
        'user-a',
      ).context?.capabilities,
    ).toEqual([capability]);
});
it.each([
  { ...ready, app: 'fleet' },
  { ...ready, userId: 'other' },
  { ...ready, state: 'ACCESS_DENIED' },
  { ...ready, context: null },
  { ...ready, context: { ...business, capabilities: ['FLEET_OPERATOR'] } },
  { ...ready, context: { ...business, capabilities: ['BUYER', 'BUYER'] } },
  { ...ready, state: 'AMBIGUOUS', context: null, choices: [business] },
  {
    ...ready,
    state: 'AMBIGUOUS',
    context: null,
    choices: [business, business],
  },
])('rejects a malformed or contradictory app context %#', (value) => {
  expect(() => parseVendorContext(value, 'user-a')).toThrow(/Vendor context/);
});
it('scopes preferences to the person and validates them with the server', async () => {
  localStorage.setItem('vt_active_business_id', businessId);
  expect(rememberedVendor('user-a')).toBeUndefined();
  saveVendorPreference('user-a', businessId);
  expect(rememberedVendor('user-b')).toBeUndefined();
  mocks.fetch.mockResolvedValue({ data: ready });
  await loadVendorContext('user-a');
  expect(mocks.fetch).toHaveBeenCalledWith('/api/v1/app-context/vendor', {
    params: { preferredBusinessId: businessId },
    cache: 'no-store',
  });
});
it('preserves a transport failure instead of treating it as onboarding', async () => {
  mocks.fetch.mockRejectedValue(Error('Offline'));
  await expect(loadVendorContext('user-a')).rejects.toThrow('Offline');
});
