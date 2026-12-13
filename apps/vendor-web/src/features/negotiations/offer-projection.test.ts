import { expect, it } from 'vitest';
import { offerStatus, projectOffer } from './offer-projection';
const item = (
  lotId: string,
  unitCode: string,
  quantity: number,
  unitPriceMinor: number,
) => ({
  lotId,
  unitCode,
  title: lotId,
  quantity,
  unitPriceMinor,
  lineTotalMinor: String(quantity * unitPriceMinor),
});
const first = [item('grain', 'KG', 2, 125), item('oil', 'LITRE', 3, 200)],
  second = [first[0], item('oil', 'LITRE', 4, 225)];
const base = {
  id: 'offer',
  lot_id: 'grain',
  buyer_business_id: 'buyer',
  seller_business_id: 'seller',
  buyer_business_name: 'Buyer',
  seller_business_name: 'Seller',
  proposed_by_business_id: 'seller',
  status: 'COUNTERED',
  version: 2,
  valid_until: '2099-12-01T00:00:00Z',
  created_at: 'today',
  updated_at: 'later',
  items: [
    { lot_id: 'grain', lot_title: 'Grain', unit_code: 'KG' },
    { lot_id: 'oil', lot_title: 'Oil', unit_code: 'LITRE' },
  ],
  termsSnapshot: { items: second, totalMinor: '1150' },
  versions: [
    {
      id: 'v1',
      version_number: 1,
      proposed_by_business_id: 'buyer',
      terms_snapshot: { items: first, totalMinor: '850' },
      created_at: 'first',
    },
    {
      id: 'v2',
      version_number: 2,
      proposed_by_business_id: 'seller',
      terms_snapshot: { items: second, totalMinor: '1150' },
      created_at: 'second',
    },
  ],
};
it('keeps every mixed-unit revision and the exact accepted version, never total-as-unit-price or a latest-version fallback', () => {
  const projected = projectOffer({
    ...base,
    status: 'ACCEPTED',
    accepted_version_id: 'v1',
  });
  expect(projected.offers.map((o) => o.items?.length)).toEqual([2, 2]);
  expect(projected.offers[0].items?.[1]).toMatchObject({
    quantity: '3',
    unit: 'LITRE',
    unitPriceMinor: '200',
    lineTotalMinor: '600',
  });
  expect(projected.acceptedTermsVersion).toMatchObject({
    versionId: 'v1',
    totalMinor: '850',
    items: [{ lotId: 'grain' }, { lotId: 'oil', quantity: '3' }],
  });
  expect(projected.originalListingAskingPrice).toBe(0);
  expect(
    projectOffer({
      ...base,
      status: 'ACCEPTED',
      accepted_version_id: 'missing',
    }).acceptedTermsVersion,
  ).toBeUndefined();
});
it('rejects inconsistent totals, missing/duplicate anchor and incomplete historical unit snapshots without quantity-one or MT defaults', () => {
  for (const items of [
    [first[1]],
    [first[0], first[0]],
    [{ ...first[0], quantity: undefined }, first[1]],
    [{ ...first[0], lineTotalMinor: '251' }, first[1]],
  ]) {
    const projected = projectOffer({
      ...base,
      termsSnapshot: { items, totalMinor: '850' },
    });
    expect(projected.currentItems).toEqual([]);
    expect(projected.termsAvailable).toBe(false);
  }
  const legacy = projectOffer({
    ...base,
    status: 'ACCEPTED',
    accepted_version_id: 'v2',
    versions: [
      {
        ...base.versions[1],
        terms_snapshot: {
          items: second.map(({ unitCode: _, ...rest }) => rest),
          totalMinor: '1150',
        },
      },
    ],
    termsSnapshot: null,
  });
  expect(legacy.acceptedTermsVersion).toBeUndefined();
  expect(legacy.offers[0].items?.[0].unitSource).toBe('current');
  expect(legacy.offers[0].termsAvailable).toBe(false);
});
it.each([
  'DRAFT',
  'OPEN',
  'COUNTERED',
  'REJECTED',
  'WITHDRAWN',
  'EXPIRED',
  'ACCEPTED',
])('maps the actual %s state explicitly', (status) => {
  expect(offerStatus(status)).toBe(status.toLowerCase());
});
it('expires actionable terms by their actual deadline and treats unknown states as read-only', () => {
  expect(offerStatus('OPEN', '2000-01-01T00:00:00Z')).toBe('expired');
  expect(offerStatus('ACCEPTED', '2000-01-01T00:00:00Z')).toBe('accepted');
  expect(offerStatus('SOMETHING_NEW')).toBe('unknown');
});
it.each([
  'NO_ORDER',
  'AWAITING_ADVANCE',
  'ADVANCE_CREATED_DEMO',
  'ADVANCE_FAILED_DEMO',
  'ORDER_CANCELLED',
])('never upgrades %s into a payment or escrow receipt', (paymentStatus) => {
  const value = projectOffer({
    ...base,
    status: 'ACCEPTED',
    accepted_version_id: 'v2',
    paymentStatus,
    isAdvancePaid: true,
    advanceEscrowPaid: true,
  });
  expect(value.isAdvancePaid).toBe(false);
  expect(value.advanceEscrowPaid).toBe(false);
  expect(value.messages).toEqual([]);
});
it('labels a matching server simulation receipt and refuses cancelled or mismatched amounts', () => {
  const receipt = {
    ...base,
    status: 'ACCEPTED',
    accepted_version_id: 'v2',
    orderId: 'order',
    orderStatus: 'CONFIRMED',
    orderAdvanceDueMinor: '230',
    paymentStatus: 'ADVANCE_PAID_DEMO',
    advancePaymentRecord: {
      id: 'receipt',
      status: 'SUCCEEDED_DEMO',
      amount_minor: '230',
      demo: true,
      transaction_reference: 'SIMULATED',
    },
  };
  expect(projectOffer(receipt)).toMatchObject({
    isAdvancePaid: true,
    advanceEscrowPaid: false,
    advancePaymentRecord: { simulated: true, amountMinor: '230' },
  });
  expect(
    projectOffer({ ...receipt, orderStatus: 'CANCELLED' }).isAdvancePaid,
  ).toBe(false);
  expect(
    projectOffer({ ...receipt, orderAdvanceDueMinor: '231' }).isAdvancePaid,
  ).toBe(false);
});
