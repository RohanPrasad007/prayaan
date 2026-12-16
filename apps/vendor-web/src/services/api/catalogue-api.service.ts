import { vtFetch } from '@/lib/api-client';
import { minorToRupees, rupeesToMinor } from '@/lib/money-adapter';
import { toBackendUnit, toUIUnit } from '@/lib/unit-adapter';
import { declaredPack } from '@/lib/sale-units';
import { ProductListing } from '@/types/product';
import { CatalogueFilterParams } from '@/types/service-contracts';
import type {
  VendorCatalogueListQuery,
  VendorCatalogueLot,
  VendorCommodityReference,
  VendorUnitReference,
} from '@vt/api-contract';

function pickupLocation(
  lot: VendorCatalogueLot,
): ProductListing['pickupLocation'] {
  const origin = lot.origin_location;
  if (!origin || typeof origin !== 'object') return undefined;
  const text = (key: string) =>
    key in origin && typeof origin[key as keyof typeof origin] === 'string'
      ? String(origin[key as keyof typeof origin])
      : undefined;
  const version =
    'sourceLocationVersion' in origin
      ? origin.sourceLocationVersion
      : undefined;
  return {
    address: text('addressLine') || text('address') || text('locationName'),
    city: text('city'),
    gateVersion:
      typeof version === 'number' && Number.isInteger(version) && version > 0
        ? version
        : undefined,
    confirmed: text('confirmationStatus') === 'USER_CONFIRMED',
  };
}

function originCity(lot: VendorCatalogueLot): string {
  const origin = lot.origin_location;
  if (
    origin &&
    typeof origin === 'object' &&
    'city' in origin &&
    typeof origin.city === 'string'
  ) {
    return origin.city;
  }
  return 'Origin not provided';
}

function originState(lot: VendorCatalogueLot): string | undefined {
  const origin = lot.origin_location;
  return origin &&
    typeof origin === 'object' &&
    'state' in origin &&
    typeof origin.state === 'string'
    ? origin.state
    : undefined;
}

function catalogueQuantity(
  value: unknown,
  field: string,
  positive = false,
): number {
  const text = String(value ?? '');
  const quantity = Number(text);
  if (
    !/^(0|[1-9]\d*)(?:\.\d+)?$/.test(text) ||
    !Number.isFinite(quantity) ||
    (positive ? quantity <= 0 : quantity < 0)
  ) {
    throw new Error(`Catalogue lot has an invalid ${field}.`);
  }
  return quantity;
}

function cataloguePriceMinor(value: unknown): number {
  const text = String(value ?? '');
  const amount = Number(text);
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(amount)) {
    throw new Error('Catalogue lot has an invalid asking price.');
  }
  return amount;
}

function adaptLotToProductListing(lot: VendorCatalogueLot): ProductListing {
  if (!lot.created_at) {
    throw new Error(`Catalogue lot ${lot.id} is missing created_at`);
  }
  const statusMap: Record<string, ProductListing['status']> = {
    PUBLISHED: 'active',
    DRAFT: 'draft',
    PAUSED: 'inactive',
    ARCHIVED: 'inactive',
  };

  const qty = catalogueQuantity(lot.available_qty, 'available quantity');
  const minimumOrderQuantity = catalogueQuantity(
    lot.minimum_order_qty,
    'minimum order quantity',
    true,
  );
  const askingPriceMinor = cataloguePriceMinor(lot.asking_price_minor);
  const status = statusMap[lot.status];
  if (!status)
    throw new Error(`Catalogue lot ${lot.id} has an unknown status.`);

  return {
    id: lot.id,
    version: lot.version,
    packingProfiles: lot.packing_profiles,
    pickupLocation: pickupLocation(lot),
    unitsPerPack: declaredPack(lot.units_per_pack),
    supplyMode: lot.supply_mode,
    commodityId: lot.commodity_id || undefined,
    sellerId: lot.seller_business_id,
    sellerBusinessName: lot.seller_name || 'Seller name not provided',
    title: lot.title,
    commodity: lot.title,
    category: lot.category_name || undefined,
    subcategory:
      lot.subcategory_name || lot.resolved_subcategory_name || undefined,
    productType: lot.commodity_name || undefined,
    originLocation: originCity(lot),
    originState: originState(lot),
    unit: toUIUnit(lot.unit_code),
    availableQuantity: qty,
    minimumOrderQuantity,
    sellerAskingPricePerUnit: minorToRupees(askingPriceMinor),
    askingPriceMinor,
    status:
      lot.status === 'PUBLISHED' && lot.supply_mode !== 'ON_DEMAND' && qty <= 0
        ? 'out_of_stock'
        : status,
    packagingType: 'Not provided',
    images: [],
    description: lot.description || '',
    createdAt: lot.created_at,
  };
}

export const catalogueApiService = {
  async getProducts(
    filters?: CatalogueFilterParams,
  ): Promise<ProductListing[]> {
    let categoryId: string | undefined;
    let categoryName: string | undefined;
    let commodityName: string | undefined;
    const category =
      filters?.category && filters.category !== 'all'
        ? filters.category
        : undefined;
    const commodity =
      filters?.commodity && filters.commodity !== 'all'
        ? filters.commodity
        : undefined;
    if (category || commodity) {
      const reference = await vtFetch<readonly VendorCommodityReference[]>(
        '/api/v1/reference/commodities',
      );
      if (category) {
        categoryId = reference.data.find(
          (row) => row.category_name.toLowerCase() === category.toLowerCase(),
        )?.category_id;
        if (!categoryId) categoryName = category;
      }
      if (commodity) {
        const match = reference.data.find(
          (row) =>
            row.name.toLowerCase() === commodity.toLowerCase() &&
            (!categoryId || row.category_id === categoryId),
        );
        commodityName = match?.name ?? commodity;
      }
    }
    const params = {
      limit: 50,
      page: 1,
      q: filters?.searchQuery || undefined,
      minPriceMinor:
        filters?.minPrice !== undefined
          ? rupeesToMinor(filters.minPrice)
          : undefined,
      maxPriceMinor:
        filters?.maxPrice !== undefined
          ? rupeesToMinor(filters.maxPrice)
          : undefined,
      unitCode:
        filters?.unit && filters.unit !== 'all'
          ? toBackendUnit(filters.unit)
          : undefined,
      categoryId,
      categoryName,
      subcategoryName:
        filters?.subcategory && filters.subcategory !== 'all'
          ? filters.subcategory
          : undefined,
      commodityName,
    } satisfies VendorCatalogueListQuery;

    const res = await vtFetch<readonly VendorCatalogueLot[]>('/api/v1/lots', {
      params,
    });
    if (!Array.isArray(res.data))
      throw new Error('Invalid catalogue response.');
    const list = res.data;
    return list.map(adaptLotToProductListing);
  },

  async getProductById(id: string): Promise<ProductListing> {
    const res = await vtFetch<VendorCatalogueLot>(`/api/v1/lots/${id}`);
    if (res.data?.id !== id)
      throw Error(
        'Product response did not match the selected listing. Refresh before ordering.',
      );
    return adaptLotToProductListing(res.data);
  },

  async getFilterTaxonomy(): Promise<{
    categories: string[];
    subcategories: { category: string; name: string }[];
    commodities: string[];
    commodityPaths: {
      category: string;
      subcategory: string | null;
      name: string;
    }[];
  }> {
    const res = await vtFetch<readonly VendorCommodityReference[]>(
      '/api/v1/reference/commodities',
    );
    if (!Array.isArray(res.data))
      throw new Error('Invalid commodity reference response.');
    const rows = res.data.filter((row) => row.item_kind !== 'SERVICE');
    return {
      commodityPaths: rows.map((row) => ({
        category: row.category_name,
        subcategory: row.subcategory_name,
        name: row.name,
      })),
      categories: Array.from(
        new Set(rows.map((c) => c.category_name).filter(Boolean)),
      ),
      subcategories: Array.from(
        new Map(
          rows
            .filter((row) => row.subcategory_name)
            .map((row) => [
              `${row.category_id}:${row.subcategory_name}`,
              {
                category: row.category_name,
                name: row.subcategory_name!,
              },
            ]),
        ).values(),
      ),
      commodities: Array.from(new Set(rows.map((c) => c.name).filter(Boolean))),
    };
  },

  async getUniqueOrigins(): Promise<string[]> {
    const products = await this.getProducts();
    return Array.from(new Set(products.map((p) => p.originLocation))).filter(
      Boolean,
    );
  },

  async getUniqueUnits(): Promise<string[]> {
    const res = await vtFetch<readonly VendorUnitReference[]>(
      '/api/v1/reference/units',
    );
    if (!Array.isArray(res.data))
      throw new Error('Invalid unit reference response.');
    return res.data.map((u) => toUIUnit(u.code));
  },
};
