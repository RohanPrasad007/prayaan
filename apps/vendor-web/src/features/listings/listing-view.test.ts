import { expect, it } from 'vitest';
import type { ProductListing } from '@/types/product';
import {
  matchesFilter,
  packingSummary,
  publicationLabel,
  stockLabel,
  visibleListings,
} from './listing-view';
const product = (changes: Partial<ProductListing> = {}) =>
  ({
    id: 'lot',
    sellerId: 'seller',
    title: 'Rice',
    commodity: 'Rice',
    originLocation: 'Surat',
    unit: 'KG',
    availableQuantity: 0,
    minimumOrderQuantity: 100,
    status: 'draft',
    publicationStatus: 'DRAFT',
    createdAt: '2026-12-14',
    ...changes,
  }) as ProductListing;
it('preserves draft/publication independently of stock across every filter', () => {
  const draft = product();
  expect(publicationLabel(draft)).toBe('Draft');
  expect(stockLabel(draft)).toBe('Out of stock');
  expect(matchesFilter(draft, 'draft')).toBe(true);
  expect(matchesFilter(draft, 'published')).toBe(false);
  expect(matchesFilter(draft, 'out_of_stock')).toBe(true);
  const published = product({
    publicationStatus: 'PUBLISHED',
    status: 'out_of_stock',
  });
  expect(publicationLabel(published)).toBe('Published');
  expect(matchesFilter(published, 'published')).toBe(true);
  expect(stockLabel(product({ supplyMode: 'ON_DEMAND' }))).toBe(
    'Made to order',
  );
  expect(
    matchesFilter(product({ supplyMode: 'ON_DEMAND' }), 'out_of_stock'),
  ).toBe(false);
  expect(stockLabel(product({ availableQuantity: NaN }))).toBe(
    'Stock unavailable',
  );
});
it('searches locality and sorts confirmed creation times deterministically without changing the cache', () => {
  const values = [
    product({ id: 'b', title: 'Wheat', createdAt: '2026-12-12' }),
    product({ id: 'a', title: 'Rice', createdAt: '2026-12-14' }),
  ];
  expect(
    visibleListings(values, 'all', 'surat', 'newest').map((p) => p.id),
  ).toEqual(['a', 'b']);
  expect(values[0].id).toBe('b');
  expect(visibleListings(values, 'all', 'no match', 'name')).toEqual([]);
});
it('distinguishes missing/unavailable packing and displays the linked version, not a library guess', () => {
  expect(packingSummary(product()).label).toBe('Check packing');
  expect(packingSummary(product({ packingProfiles: [] })).label).toBe(
    'No packing linked',
  );
  const linked = {
    profileId: 'profile',
    profileVersion: 1,
    isDefault: true,
    name: '50 kg bag',
    saleUnitCode: 'KG',
    archived: false,
    declaration: {
      unitsPerPack: '50',
      packageType: 'bag',
      lengthMm: 800,
      widthMm: 500,
      heightMm: 250,
      grossWeightGrams: 51000,
      stackable: true,
      maxStackHeightMm: null,
    },
  };
  expect(packingSummary(product({ packingProfiles: [linked] }))).toEqual({
    label: '50 kg bag · v1',
    detail: '50 KG per bag',
    needsReview: false,
  });
  expect(
    packingSummary(
      product({ packingProfiles: [{ ...linked, saleUnitCode: 'BAG' }] }),
    ).needsReview,
  ).toBe(true);
  expect(
    packingSummary(
      product({ packingProfiles: [{ ...linked, archived: true }] }),
    ).needsReview,
  ).toBe(true);
});
