import { expect, it } from 'vitest';
import type { ProductListing } from '@/types/product';
import {
  catalogueProducts,
  catalogueUrl,
  readCatalogueView,
  safeCatalogueReturn,
  purchaseBlocker,
  shippingPacking,
} from './catalogue-view';
const product = {
  id: 'rice',
  sellerId: 'seller',
  status: 'active',
  unit: 'KG',
  availableQuantity: 1000,
  minimumOrderQuantity: 100,
  sellerAskingPricePerUnit: 10,
  originLocation: 'Mumbai',
  createdAt: '2026-12-14',
} as ProductListing;
it('round-trips all supported search/filter/page context and rejects unsafe return paths', () => {
  const filters = {
    searchQuery: 'Rice & feed',
    category: 'Goods',
    subcategory: 'Grains',
    commodity: 'Rice',
    originLocation: 'Mumbai',
    unit: 'KG',
    inStockOnly: true,
    minPrice: 0,
    maxPrice: 10.25,
    sortBy: 'price_asc' as const,
    productId: 'lot-1',
  };
  const url = catalogueUrl(filters, 3);
  expect(readCatalogueView(new URLSearchParams(url.split('?')[1]))).toEqual({
    filters,
    page: 3,
  });
  expect(safeCatalogueReturn(url)).toBe(url);
  for (const input of [
    'https://evil.test/catalogue',
    '//evil.test/catalogue',
    '/staff',
    '/catalogue/../staff',
  ])
    expect(safeCatalogueReturn(input)).toBe('/catalogue');
});
it('ignores invalid numeric URL inputs rather than interpreting them as zero', () => {
  expect(
    readCatalogueView(new URLSearchParams('minPrice=0.29')).filters.minPrice,
  ).toBe(0.29);
  expect(
    readCatalogueView(
      new URLSearchParams('minPrice=NaN&maxPrice=-1&page=-2&sort=evil'),
    ),
  ).toEqual({ filters: { sortBy: 'newest' }, page: 1 });
});
it('applies loaded-view origin/stock filters and sorts prices within sale units', () => {
  const rows = [
    { ...product, id: 'kg-high', sellerAskingPricePerUnit: 20 },
    { ...product, id: 'kg-low' },
    { ...product, id: 'bag', unit: 'Bag', sellerAskingPricePerUnit: 500 },
    {
      ...product,
      id: 'demand',
      supplyMode: 'ON_DEMAND' as const,
      availableQuantity: 0,
    },
  ];
  expect(
    catalogueProducts(rows, { sortBy: 'price_asc' }).map((p) => p.id),
  ).toEqual(['bag', 'demand', 'kg-low', 'kg-high']);
  expect(
    catalogueProducts(rows, {
      inStockOnly: true,
      originLocation: 'mumbai',
    }).map((p) => p.id),
  ).not.toContain('demand');
  expect(catalogueProducts(rows, { originLocation: 'Surat' })).toEqual([]);
  expect(rows[0].id).toBe('kg-high');
});
it('keeps own, unpublished, stale, insufficient stock and permission blockers explicit', () => {
  expect(purchaseBlocker(product, 'buyer')).toBeNull();
  expect(purchaseBlocker(product, 'seller')).toContain('your business');
  expect(purchaseBlocker({ ...product, status: 'draft' }, 'buyer')).toContain(
    'not available',
  );
  expect(purchaseBlocker(product, 'buyer', true, false)).toContain(
    'Refreshing',
  );
  expect(purchaseBlocker(product, 'buyer', false)).toContain('Buyer');
  expect(
    purchaseBlocker({ ...product, availableQuantity: 20 }, 'buyer'),
  ).toContain('minimum');
  expect(
    purchaseBlocker(
      { ...product, supplyMode: 'ON_DEMAND', availableQuantity: 0 },
      'buyer',
    ),
  ).toBeNull();
});
it('never invents packing or follows a newer library version', () => {
  expect(shippingPacking(product).title).toContain('unavailable');
  expect(shippingPacking({ ...product, packingProfiles: [] }).title).toContain(
    'Seller review',
  );
  const p = {
    profileId: 'p',
    profileVersion: 1,
    isDefault: true,
    archived: false,
    name: 'Rice bag',
    saleUnitCode: 'KG',
    declaration: {
      unitsPerPack: '50',
      packageType: 'bag',
      lengthMm: 800,
      widthMm: 500,
      heightMm: 250,
      grossWeightGrams: 51000,
    },
  } as any;
  expect(shippingPacking({ ...product, packingProfiles: [p] })).toMatchObject({
    title: 'Rice bag · version 1',
    detail: 'One outer bag contains 50 KG.',
  });
  expect(
    shippingPacking({ ...product, unit: 'Bag', packingProfiles: [p] }).title,
  ).toContain('Seller review');
});
