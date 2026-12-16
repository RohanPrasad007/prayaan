import { SupportedUnit } from '@/lib/constants';
import type { VendorLotPackingProfile } from '@vt/api-contract';

export interface MarketBenchmark {
  source: string;
  pricePerUnit: number;
  priceMinor?: number; // Minor currency unit (Difference 2 - data.md)
  unit: SupportedUnit | string;
  date: string;
  isSeeded: boolean;
  marketLocation: string;
}

export interface B2BTaxonomyItem {
  category: string;
  subcategory: string;
  productType: string;
  recommendedPack?: string;
  netWeightPack?: string;
  tarePackaging?: string;
  outerDimensions?: string;
  handlingStorage?: string;
  volumeDataToCapture?: string;
  defaultPackingStatus?: string;
  operatingNote?: string;
  sourceEvidence?: string;
}

export interface ProductListing {
  pickupLocation?: {
    address?: string;
    city?: string;
    gateVersion?: number;
    confirmed: boolean;
  };
  publicationNotice?: string;
  publicationStatus?: string;
  unitsPerPack?: string | null;
  supplyMode?: 'STOCKED' | 'ON_DEMAND';
  version?: number;
  packingProfiles?: readonly VendorLotPackingProfile[];
  id: string;
  commodityId?: string;
  sellerId: string;
  sellerBusinessName: string;
  title: string;
  commodity: string;
  category?: string; // Level 1 — Main Category
  subcategory?: string; // Level 2 — Subcategory
  productType?: string; // Level 3 — Product / service type
  variety?: string;
  grade?: string;
  originLocation: string;
  originState?: string;
  unit: string;
  availableQuantity: number;
  minimumOrderQuantity: number;
  sellerAskingPricePerUnit: number;
  askingPriceMinor?: number; // Minor currency units: int8 in data.md table product_lots (Difference 2)
  marketBenchmark?: MarketBenchmark;
  status: 'active' | 'draft' | 'out_of_stock' | 'inactive';
  packagingType: string;
  images: string[];
  description?: string;
  recommendedPack?: string;
  handlingStorage?: string;
  operatingNote?: string;
  lastPriceUpdatedAt?: string;
  createdAt: string;
}
