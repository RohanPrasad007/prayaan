import { vtFetch, getActiveBusinessId, isValidUuid } from '@/lib/api-client';
import { minorToRupees, rupeesToMinor } from '@/lib/money-adapter';
import { toBackendUnit } from '@/lib/unit-adapter';
import { ProductListing } from '@/types/product';
import { CreateListingDto } from '@/types/service-contracts';
import { declaredPack } from '@/lib/sale-units';
import type {
  VendorLotDetail,
  VendorOwnedLot,
  VendorOwnedLotQuery,
  VendorCommodityReference,
} from '@vt/api-contract';

function resolveBusinessId(explicitId?: string): string {
  return explicitId || getActiveBusinessId();
}

function adaptBackendLot(
  lot: VendorOwnedLot | VendorLotDetail,
): ProductListing {
  if (!lot.created_at) {
    throw new Error(`Listing ${lot.id} is missing created_at`);
  }
  const statusMap: Record<string, ProductListing['status']> = {
    PUBLISHED: 'active',
    DRAFT: 'draft',
    PAUSED: 'inactive',
    ARCHIVED: 'inactive',
  };

  const qty = parseFloat(lot.available_qty);
  const origin = lot.origin_location;
  const originCity =
    origin &&
    typeof origin === 'object' &&
    'city' in origin &&
    typeof origin.city === 'string'
      ? origin.city
      : '';

  return {
    id: lot.id,
    unitsPerPack: declaredPack(lot.units_per_pack),
    supplyMode: lot.supply_mode,
    version: lot.version,
    packingProfiles: lot.packing_profiles,
    publicationStatus: lot.status,
    sellerId: lot.seller_business_id,
    sellerBusinessName: lot.seller_name || '',
    title: lot.title,
    commodity: lot.title,
    category: lot.category_name || undefined,
    subcategory:
      lot.subcategory_name || lot.resolved_subcategory_name || undefined,
    productType: lot.commodity_name || undefined,
    originLocation: originCity,
    unit: lot.unit_code,
    availableQuantity: qty,
    minimumOrderQuantity: parseFloat(lot.minimum_order_qty),
    sellerAskingPricePerUnit: minorToRupees(lot.asking_price_minor),
    askingPriceMinor: Number(lot.asking_price_minor),
    status:
      lot.status === 'PUBLISHED' && lot.supply_mode !== 'ON_DEMAND' && qty <= 0
        ? 'out_of_stock'
        : statusMap[lot.status],
    packagingType: '',
    images: [],
    createdAt: lot.created_at,
  };
}

export const listingApiService = {
  async getListingForManagement(
    lotId: string,
    sellerBusinessId?: string,
  ): Promise<ProductListing> {
    const businessId = resolveBusinessId(sellerBusinessId);
    const result = await vtFetch<VendorLotDetail>(`/api/v1/lots/${lotId}`);
    if (
      result.data?.id !== lotId ||
      result.data.seller_business_id !== businessId
    )
      throw Error('Current listing could not be confirmed for this Seller.');
    return adaptBackendLot(result.data);
  },
  async getListingTaxonomy(): Promise<readonly VendorCommodityReference[]> {
    const res = await vtFetch<readonly VendorCommodityReference[]>(
      '/api/v1/reference/commodities',
    );
    if (!Array.isArray(res.data))
      throw new Error('Invalid commodity reference response.');
    return res.data.filter((row) => row.item_kind !== 'SERVICE');
  },
  async getMyListings(sellerBusinessId?: string): Promise<ProductListing[]> {
    const bizId = resolveBusinessId(sellerBusinessId);
    if (!isValidUuid(bizId)) {
      return [];
    }
    const query: VendorOwnedLotQuery = { businessId: bizId };
    const res = await vtFetch<VendorOwnedLot[]>('/api/v1/lots/mine', {
      params: query,
    });

    if (!Array.isArray(res.data))
      throw new Error('Invalid owned-listings response.');
    const list = res.data;
    return list.map(adaptBackendLot);
  },

  async getPriceEditAllowance(sellerBusinessId?: string): Promise<{
    usedToday: number;
    remainingToday: number;
    limit: number;
  }> {
    const bizId = resolveBusinessId(sellerBusinessId);
    if (!isValidUuid(bizId)) {
      throw new Error('Select a business to view its price edit allowance.');
    }
    const res = await vtFetch<{
      istDay: string;
      used: number;
      remaining: number;
      limit: number;
    }>('/api/v1/price-change-quota', {
      params: { businessId: bizId },
    });

    return {
      usedToday: res.data.used,
      remainingToday: res.data.remaining,
      limit: res.data.limit,
    };
  },

  async updateListingPrice(
    lotId: string,
    newRupeesPrice: number,
    sellerBusinessId?: string,
  ): Promise<ProductListing> {
    const bizId = resolveBusinessId(sellerBusinessId);
    const minorPrice = rupeesToMinor(newRupeesPrice);
    await vtFetch(`/api/v1/lots/${lotId}/price`, {
      method: 'POST',
      body: JSON.stringify({ askingPriceMinor: minorPrice }),
      params: { businessId: bizId },
    });

    const res = await vtFetch<VendorLotDetail>(`/api/v1/lots/${lotId}`);
    return adaptBackendLot(res.data);
  },

  async updateAvailableQuantity(
    lotId: string,
    newQuantity: number,
    sellerBusinessId?: string,
  ): Promise<ProductListing> {
    const bizId = resolveBusinessId(sellerBusinessId);
    await vtFetch(`/api/v1/lots/${lotId}/quantity`, {
      method: 'POST',
      body: JSON.stringify({ availableQty: newQuantity }),
      params: { businessId: bizId },
    });

    const res = await vtFetch<VendorLotDetail>(`/api/v1/lots/${lotId}`);
    return adaptBackendLot(res.data);
  },

  async updateListing(
    lotId: string,
    updates: Partial<CreateListingDto> & { status?: ProductListing['status'] },
    sellerBusinessId?: string,
  ): Promise<ProductListing> {
    const unsupported = Object.keys(updates).filter(
      (key) =>
        key !== 'availableQuantity' && key !== 'sellerAskingPricePerUnit',
    );
    if (unsupported.length > 0 || Object.keys(updates).length === 0) {
      throw new Error(
        'Connected listings support stock and price changes only. Create a new listing for other details.',
      );
    }
    const bizId = resolveBusinessId(sellerBusinessId);
    if (updates.sellerAskingPricePerUnit !== undefined) {
      await this.updateListingPrice(
        lotId,
        updates.sellerAskingPricePerUnit,
        bizId,
      );
    }
    if (updates.availableQuantity !== undefined) {
      await this.updateAvailableQuantity(
        lotId,
        updates.availableQuantity,
        bizId,
      );
    }
    const res = await vtFetch<VendorLotDetail>(`/api/v1/lots/${lotId}`);
    return adaptBackendLot(res.data);
  },

  async deleteListing(lotId: string): Promise<void> {
    await this.pauseListing(lotId);
  },

  async createListing(
    dto: CreateListingDto,
    sellerBusinessId?: string,
  ): Promise<ProductListing> {
    const bizId = resolveBusinessId(sellerBusinessId);
    if (!isValidUuid(bizId)) {
      throw new Error(
        'Active merchant business registration is required to create a listing. Please complete onboarding first.',
      );
    }
    const unitCode = toBackendUnit(dto.unit);
    const links = dto.packingProfiles;
    if (
      !links?.length ||
      links.length > 20 ||
      links.filter((p) => p.isDefault).length !== 1 ||
      new Set(links.map((p) => p.profileId)).size !== links.length
    ) {
      throw new Error(
        'Attach one or more packing profiles and choose exactly one default before creating a listing.',
      );
    }

    const originCity = dto.originCity?.trim();
    if (!originCity || originCity.length < 2 || originCity.length > 100) {
      throw new Error(
        'Enter the actual pickup city before creating a listing.',
      );
    }
    const locationName = dto.originLocation.trim();
    const originLocation = dto.originPin ?? {
      city: originCity,
      ...(locationName.length >= 2 ? { locationName } : {}),
    };

    const body = {
      sellerBusinessId: bizId,
      commodityId: dto.commodityId,
      categoryId: dto.categoryId,
      subcategoryName: dto.subcategoryName,
      customCategoryName: dto.customCategoryName,
      customCommodityName: dto.customCommodityName,
      title: dto.title,
      unitCode,
      ...(dto.unitsPerPack === undefined
        ? {}
        : { unitsPerPack: dto.unitsPerPack }),
      askingPriceMinor: rupeesToMinor(dto.sellerAskingPricePerUnit),
      availableQty: dto.availableQuantity,
      minimumOrderQty: dto.minimumOrderQuantity,
      description: `${dto.commodity} ${dto.variety || ''} - ${dto.packagingType}`,
      originLocation,
      packingProfiles: links,
    };

    const res = await vtFetch<{ id: string }>('/api/v1/lots', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    if (!res.data?.id)
      throw Error(
        'Creation outcome is unknown. Check My listings before creating again.',
      );
    let publicationNotice: string | undefined;
    // Auto-publish if required
    try {
      await vtFetch(`/api/v1/lots/${res.data.id}/publish`, {
        method: 'POST',
      });
    } catch (reason) {
      publicationNotice =
        reason instanceof Error
          ? reason.message
          : 'Publication could not be confirmed. Review the listing before retrying.';
    }

    try {
      const created = await vtFetch<VendorLotDetail>(
        `/api/v1/lots/${res.data.id}`,
      );
      if (
        created.data?.id !== res.data.id ||
        created.data.seller_business_id !== bizId
      )
        throw Error('Readback did not match the created listing.');
      return { ...adaptBackendLot(created.data), publicationNotice };
    } catch {
      throw new Error(
        'Listing was created, but its current status could not be loaded. Refresh listings before retrying.',
      );
    }
  },

  async publishListing(lotId: string): Promise<ProductListing> {
    await vtFetch(`/api/v1/lots/${lotId}/publish`, { method: 'POST' });
    const res = await vtFetch<VendorLotDetail>(`/api/v1/lots/${lotId}`);
    if (res.data?.id !== lotId || res.data.status !== 'PUBLISHED')
      throw Error(
        'Publication outcome could not be confirmed. Refresh this listing before trying again.',
      );
    return adaptBackendLot(res.data);
  },

  async pauseListing(lotId: string): Promise<ProductListing> {
    await vtFetch(`/api/v1/lots/${lotId}/pause`, { method: 'POST' });
    const res = await vtFetch<VendorLotDetail>(`/api/v1/lots/${lotId}`);
    return adaptBackendLot(res.data);
  },

  async archiveListing(lotId: string): Promise<ProductListing> {
    await vtFetch(`/api/v1/lots/${lotId}/archive`, { method: 'POST' });
    const res = await vtFetch<VendorLotDetail>(`/api/v1/lots/${lotId}`);
    return adaptBackendLot(res.data);
  },
};
