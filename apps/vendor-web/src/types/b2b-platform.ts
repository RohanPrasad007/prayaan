import {
  DbProfile,
  DbBusiness,
  DbBusinessMembership,
  DbBusinessCapability,
  BusinessCapabilityType,
} from './schema-entities';

export type WorkspaceMode = 'BUYER' | 'SELLER' | 'buyer' | 'supplier';

export interface MerchantProfile {
  userId: string;
  vendorId: string;
  companyName: string;
  contactPerson: string;
  gstin: string;
  phone: string;
  activeWorkspace: 'BUYER' | 'SELLER';

  // Normalized Schema Entities (Difference 3 as per data.md)
  profile?: DbProfile;
  business?: DbBusiness;
  membership?: DbBusinessMembership;
  capabilities?: DbBusinessCapability[];
}

export interface B2BDivision {
  id: string;
  title: string;
  categories: string[];
}

export interface MarketRateIndexItem {
  id: string;
  name: string;
  symbol: string;
  price: string;
  change: string;
  isPositive: boolean;
  market: string;
}

export type VehicleModelType =
  | '14ft Eicher (4,000kg / 18 CBM)'
  | '20ft Container (12,000kg / 33 CBM)'
  | '32ft MXL Container (18,000kg / 68 CBM)'
  | 'Flatbed Trailer (25,000kg / Open Deck)'
  | 'Tata Intra V30 Gold (1,500kg / 6.5 CBM)';

export type UniversalPackagingType =
  | 'Master Cartons'
  | 'Pallets'
  | 'Steel Drums'
  | 'FIBC Jumbo Bags'
  | 'Crates'
  | 'Barrels'
  | 'Coils & Bundles';

export interface FastRFQParams {
  category: string;
  productType: string;
  hsnCode?: string;
  quantity: number;
  unit: string;
  destinationHub: string;
  pincode?: string;
}
