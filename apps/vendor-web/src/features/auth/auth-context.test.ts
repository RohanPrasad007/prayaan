import { describe, expect, it } from 'vitest';
import { buildVendorFromMe } from './auth-context';
import type { MeResponse } from '@/services/api/auth-api.service';
const first = '11111111-1111-4111-8111-111111111111',
  second = '22222222-2222-4222-8222-222222222222';
const me: MeResponse = {
  userId: 'user-1',
  email: 'owner@example.test',
  phoneNumber: null,
  profile: null,
  businesses: [first, second].map((id, index) => ({
    id,
    public_ref: `B-${index}`,
    name: index ? 'Second' : 'First',
    kind: 'VENDOR',
    status: 'ACTIVE',
    role: 'MEMBER',
    capabilities: ['BUYER'],
  })),
  vendorContext: {
    app: 'vendor',
    userId: 'user-1',
    displayName: 'Owner',
    state: 'READY',
    context: {
      businessId: second,
      businessName: 'Validated second',
      capabilities: ['SELLER'],
    },
    choices: [],
  },
};
describe('validated Vendor mapping', () => {
  it('uses only the projection regardless of membership order and separates person and business IDs', () => {
    for (const businesses of [me.businesses, [...me.businesses].reverse()]) {
      const vendor = buildVendorFromMe({ ...me, businesses });
      expect(vendor.id).toBe('user-1');
      expect(vendor.business?.id).toBe(second);
      expect(vendor.businessName).toBe('Validated second');
      expect(vendor.capabilities?.map((c) => c.capability)).toEqual(['SELLER']);
    }
  });
  it('does not trust cached membership or a profile without a matching projection', () => {
    expect(() =>
      buildVendorFromMe({ ...me, vendorContext: undefined }),
    ).toThrow(/Vendor context/);
    expect(() =>
      buildVendorFromMe({
        ...me,
        vendorContext: { ...me.vendorContext!, userId: 'other-user' },
      }),
    ).toThrow(/Vendor context/);
  });
  it('does not turn denied context into onboarding', () => {
    expect(() =>
      buildVendorFromMe({
        ...me,
        vendorContext: {
          ...me.vendorContext!,
          state: 'ACCESS_DENIED',
          context: null,
        },
      }),
    ).toThrow(/Resolve/);
  });
  it('represents real onboarding without membership fallback or invented entitlement', () => {
    const vendor = buildVendorFromMe({
      ...me,
      vendorContext: {
        ...me.vendorContext!,
        state: 'ONBOARDING_REQUIRED',
        context: null,
      },
    });
    expect(vendor.id).toBe('user-1');
    expect(vendor.business).toBeUndefined();
    expect(vendor.businessName).toBe('');
    expect(vendor.capabilities).toEqual([]);
    expect(vendor.gstin).toBeUndefined();
    expect(vendor.pan).toBeUndefined();
    expect(vendor.isVerified).toBe(false);
    expect(vendor.subscriptionStatus).toBe('pending');
    expect(vendor.listingPublicationEligible).toBe(false);
  });
});
