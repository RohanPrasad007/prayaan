import type {
  CatalogueFilterParams,
  CatalogueSortOption,
} from '@/types/service-contracts';
import type { ProductListing } from '@/types/product';
import { toBackendUnit } from '@/lib/unit-adapter';
import { rupeesToMinor } from '@/lib/money-adapter';
const sorts: CatalogueSortOption[] = [
  'newest',
  'price_asc',
  'price_desc',
  'quantity_desc',
];
const textKeys = [
  'category',
  'subcategory',
  'commodity',
  'originLocation',
  'unit',
  'productId',
] as const;
export function readCatalogueView(params: URLSearchParams) {
  const filters: CatalogueFilterParams = {
    sortBy: sorts.includes(params.get('sort') as CatalogueSortOption)
      ? (params.get('sort') as CatalogueSortOption)
      : 'newest',
  };
  for (const key of textKeys) {
    const value = params.get(key)?.trim();
    if (value && value.length <= 180 && value !== 'all') filters[key] = value;
  }
  const search = (params.get('search') || params.get('q'))?.trim();
  if (search && search.length <= 100) filters.searchQuery = search;
  if (!filters.productId && params.get('id'))
    filters.productId = params.get('id')!.slice(0, 180);
  for (const key of ['minPrice', 'maxPrice'] as const) {
    const raw = params.get(key);
    if (raw !== null) {
      try {
        rupeesToMinor(raw);
        filters[key] = Number(raw);
      } catch {
        /* Invalid URL prices remain unset. */
      }
    }
  }
  if (params.get('inStockOnly') === '1') filters.inStockOnly = true;
  const rawPage = params.get('page') ?? '1';
  const page = /^\d+$/.test(rawPage)
    ? Math.min(1000, Math.max(1, Number(rawPage)))
    : 1;
  return { filters, page };
}
export function catalogueUrl(filters: CatalogueFilterParams, page = 1) {
  const params = new URLSearchParams();
  for (const key of textKeys) if (filters[key]) params.set(key, filters[key]!);
  if (filters.searchQuery) params.set('search', filters.searchQuery);
  for (const key of ['minPrice', 'maxPrice'] as const)
    if (filters[key] !== undefined) params.set(key, String(filters[key]));
  if (filters.inStockOnly) params.set('inStockOnly', '1');
  if (filters.sortBy && filters.sortBy !== 'newest')
    params.set('sort', filters.sortBy);
  if (page > 1) params.set('page', String(page));
  return '/catalogue' + (params.size ? '?' + params.toString() : '');
}
export function safeCatalogueReturn(value: string | null) {
  if (!value || !/^\/catalogue(?:\?|$)/.test(value) || value.length > 3000)
    return '/catalogue';
  const view = readCatalogueView(
    new URLSearchParams(value.split('?')[1] ?? ''),
  );
  return catalogueUrl(view.filters, view.page);
}
export function productDetailsUrl(id: string, returnTo = '/catalogue') {
  return `/catalogue/${encodeURIComponent(id)}?returnTo=${encodeURIComponent(safeCatalogueReturn(returnTo))}`;
}
export function catalogueProducts(
  products: ProductListing[],
  filters: CatalogueFilterParams,
) {
  const list = products.filter(
    (product) =>
      (!filters.productId || product.id === filters.productId) &&
      (!filters.originLocation ||
        filters.originLocation === 'all' ||
        product.originLocation.toLowerCase() ===
          filters.originLocation.toLowerCase()) &&
      (!filters.inStockOnly ||
        (product.supplyMode !== 'ON_DEMAND' &&
          product.availableQuantity >= product.minimumOrderQuantity)),
  );
  return [...list].sort((a, b) => {
    const tie = () => a.id.localeCompare(b.id);
    if (
      filters.sortBy === 'price_asc' ||
      filters.sortBy === 'price_desc' ||
      filters.sortBy === 'quantity_desc'
    ) {
      // Prices and quantities in BAG and KG cannot be compared as equivalent goods.
      const group = a.unit.toLowerCase().localeCompare(b.unit.toLowerCase());
      if (group) return group;
      if (filters.sortBy === 'quantity_desc') {
        const demand =
          Number(a.supplyMode === 'ON_DEMAND') -
          Number(b.supplyMode === 'ON_DEMAND');
        if (demand) return demand;
        return b.availableQuantity - a.availableQuantity || tie();
      }
      return (
        (filters.sortBy === 'price_asc'
          ? a.sellerAskingPricePerUnit - b.sellerAskingPricePerUnit
          : b.sellerAskingPricePerUnit - a.sellerAskingPricePerUnit) || tie()
      );
    }
    return (
      (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0) || tie()
    );
  });
}
export function purchaseBlocker(
  product: ProductListing,
  businessId: string,
  canBuy = true,
  fresh = true,
): string | null {
  if (!fresh)
    return 'Refreshing listing. Wait for the current price and availability.';
  if (!businessId) return 'Select a Buyer business to order.';
  if (product.sellerId === businessId)
    return 'This is your business’s listing. Manage it in My listings.';
  if (!canBuy) return 'A Buyer workspace is required to order.';
  if (product.status !== 'active')
    return product.status === 'out_of_stock'
      ? 'Out of stock. Browse another listing.'
      : 'This listing is not available for new orders.';
  if (
    !Number.isFinite(product.minimumOrderQuantity) ||
    product.minimumOrderQuantity <= 0 ||
    !Number.isFinite(product.sellerAskingPricePerUnit) ||
    product.sellerAskingPricePerUnit < 0
  )
    return 'Price or minimum order is unavailable. Refresh this listing.';
  if (
    product.supplyMode !== 'ON_DEMAND' &&
    (!Number.isFinite(product.availableQuantity) ||
      product.availableQuantity < product.minimumOrderQuantity)
  )
    return 'Recorded stock cannot cover the minimum order.';
  return null;
}
export function shippingPacking(product: ProductListing) {
  if (!product.packingProfiles)
    return {
      title: 'Packing declaration unavailable',
      detail: 'Refresh the listing before relying on packing details.',
    };
  const defaults = product.packingProfiles.filter((p) => p.isDefault);
  const profile = defaults[0];
  let unit = '';
  try {
    unit = toBackendUnit(product.unit);
  } catch {
    return {
      title: 'Sale unit unavailable',
      detail: 'Ask the Seller to review this listing.',
    };
  }
  if (
    defaults.length !== 1 ||
    !profile ||
    profile.archived ||
    profile.saleUnitCode !== unit
  )
    return {
      title: 'Packing needs Seller review',
      detail: 'No current matching default declaration is confirmed.',
    };
  const d = profile.declaration;
  const values = [
    Number(d?.unitsPerPack),
    d?.lengthMm,
    d?.widthMm,
    d?.heightMm,
    Number(d?.grossWeightGrams),
  ];
  if (values.some((v) => !Number.isFinite(v) || Number(v) <= 0))
    return {
      title: 'Packing declaration incomplete',
      detail: 'Ask the Seller to review the linked version.',
    };
  return {
    title: `${profile.name} · version ${profile.profileVersion}`,
    detail: `One outer ${d.packageType} contains ${d.unitsPerPack} ${product.unit}.`,
    measurements: `${d.lengthMm} × ${d.widthMm} × ${d.heightMm} mm · ${d.grossWeightGrams} g gross per full package.`,
  };
}
