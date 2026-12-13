import { expect, it } from 'vitest';
import type { VendorPaymentReadiness } from '@vt/api-contract';
import { currentCheckoutConsent } from './payment-consent';
import { checkoutMoney } from './price-format';
const ready: VendorPaymentReadiness = {
  orderId: 'order-a',
  status: 'PLACED',
  canPayAdvance: true,
  advanceDueMinor: '25000',
  advanceSchedule: 'UPFRONT_20_TOTAL',
  requiresCheckoutConsent: true,
  orderVersion: 4,
  totalMinor: '125000',
  missingFreightConsignmentIds: [],
  freightByConsignment: [
    {
      consignmentId: 'cargo-a',
      state: 'ESTIMATED',
      estimateId: 'q-a',
      amountMinor: '25000',
    },
  ],
};
it('pins the exact server version/total/current quote IDs and refuses missing or duplicate approval data', () => {
  expect(currentCheckoutConsent(ready)).toEqual({
    expectedOrderVersion: 4,
    expectedTotalMinor: '125000',
    freightEstimateIds: ['q-a'],
  });
  for (const value of [
    { ...ready, canPayAdvance: false },
    { ...ready, totalMinor: undefined },
    { ...ready, requiresCheckoutConsent: false },
    { ...ready, missingFreightConsignmentIds: ['cargo-a'] },
    {
      ...ready,
      freightByConsignment: [
        ...ready.freightByConsignment,
        ...ready.freightByConsignment,
      ],
    },
  ])
    expect(() => currentCheckoutConsent(value)).toThrow();
  expect(
    currentCheckoutConsent({
      ...ready,
      advanceSchedule: 'LEGACY_GOODS_20_FREIGHT_FULL',
      requiresCheckoutConsent: false,
    }),
  ).toBeUndefined();
});
it('formats API int8 paise exactly above the floating-point safe boundary', () => {
  expect(checkoutMoney('9223372036854775807')).toBe(
    '₹92,23,37,20,36,85,47,758.07',
  );
  expect(checkoutMoney('25001')).toBe('₹250.01');
  expect(() => checkoutMoney('NaN')).toThrow();
});
