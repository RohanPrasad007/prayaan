import { expect, it } from 'vitest';
import { projectOffer } from './offer-projection';
import {
  currentProposer,
  revisionLabel,
  tradeGuidance,
} from './trade-guidance';
import type { CommercialOffer } from '@/types/negotiation';
const thread = projectOffer({
  id: 'offer',
  buyer_business_id: 'buyer',
  seller_business_id: 'seller',
  buyer_business_name: 'Buyer',
  seller_business_name: 'Seller',
  status: 'OPEN',
  version: 2,
  proposed_by_business_id: 'seller',
  items: [],
  versions: [],
  created_at: '2026-12-14',
  updated_at: '2026-12-14',
});
it('identifies whose response is required for Buyer and Seller without guessing', () => {
  expect(tradeGuidance(thread, 'buyer')).toMatchObject({
    title: 'Your response is needed',
    needsResponse: true,
  });
  expect(tradeGuidance(thread, 'seller')).toMatchObject({
    title: 'Waiting for Buyer',
    needsResponse: false,
  });
  expect(
    currentProposer({ ...thread, proposerBusinessId: 'outsider' }),
  ).toBeUndefined();
  expect(
    currentProposer({
      ...thread,
      proposerBusinessId: undefined,
      version: undefined,
      offers: [{ senderId: 'seller' } as CommercialOffer],
    }),
  ).toBeUndefined();
});
it('uses the matching version rather than the final array position for response ownership', () => {
  expect(
    currentProposer({
      ...thread,
      proposerBusinessId: undefined,
      offers: [
        { version: 2, senderId: 'seller' },
        { version: 1, senderId: 'buyer' },
      ] as CommercialOffer[],
    }),
  ).toBe('seller');
});
it('keeps accepted Buyer conversion separate from Seller waiting and existing orders', () => {
  expect(
    tradeGuidance({ ...thread, status: 'accepted' }, 'buyer').detail,
  ).toMatch(/delivery gate/);
  expect(
    tradeGuidance({ ...thread, status: 'accepted' }, 'seller').detail,
  ).toMatch(/Waiting for Buyer/);
  expect(
    tradeGuidance({ ...thread, status: 'accepted', orderId: 'order' }, 'buyer')
      .title,
  ).toBe('Order created');
});
it('blocks response guidance for expired or malformed validity', () => {
  expect(
    tradeGuidance({ ...thread, validUntil: '2000-01-01' }, 'buyer')
      .needsResponse,
  ).toBe(false);
  expect(
    tradeGuidance({ ...thread, validUntil: 'invalid' }, 'buyer').title,
  ).toBe('Offer validity unavailable');
});
it('labels old revisions as history and never calls unversioned terms current', () => {
  expect(
    revisionLabel({ id: 'old', version: 1 } as CommercialOffer, thread),
  ).toBe('Superseded · history only');
  expect(
    revisionLabel({ id: 'current', version: 2 } as CommercialOffer, thread),
  ).toBe('Current offer');
  expect(
    revisionLabel({ id: 'accepted', version: 1 } as CommercialOffer, {
      ...thread,
      acceptedVersionId: 'accepted',
    }),
  ).toBe('Accepted terms');
  expect(
    revisionLabel({ id: 'unknown' } as CommercialOffer, {
      ...thread,
      version: undefined,
    }),
  ).toBe('Historical proposal · version unconfirmed');
});
