import type { CartState, SupplierCartGroup } from '@/types/cart';
import type { PaymentMethodType } from '@/types/payment';
import type { ProductListing } from '@/types/product';
import type { RequestForQuote, RFQQuote } from '@/types/negotiation';
import type { VendorLotPackingSelection } from '@vt/api-contract';
import type { ContactInput } from '@/features/contacts/service';
import type { ConfirmedPin } from '@/features/locations/operational-pin';

export type CatalogueSortOption =
  'price_asc' | 'price_desc' | 'quantity_desc' | 'newest';

export interface CatalogueFilterParams {
  category?: string;
  subcategory?: string;
  commodity?: string;
  originLocation?: string;
  unit?: string;
  minPrice?: number;
  maxPrice?: number;
  searchQuery?: string;
  inStockOnly?: boolean;
  sortBy?: CatalogueSortOption;
  productId?: string;
}

export interface CreateListingDto {
  unitsPerPack?: number;
  packingProfiles: readonly VendorLotPackingSelection[];
  title: string;
  commodity: string;
  commodityId?: string;
  categoryId?: string;
  subcategoryName?: string;
  customCategoryName?: string;
  customCommodityName?: string;
  variety?: string;
  grade?: string;
  originLocation: string;
  originCity?: string;
  originPin?: { locationId: string; version: number };
  unit: ProductListing['unit'];
  availableQuantity: number;
  minimumOrderQuantity: number;
  sellerAskingPricePerUnit: number;
  packagingType: string;
}

export interface CheckoutDestination {
  deliveryContact?: ContactInput;
  contactConfirmed?: boolean;
  pin?: { locationId: string; version: number };
  city: string;
  address: string;
}

export interface CreateOrderParams {
  cart: CartState;
  destination: CheckoutDestination;
  buyerId: string;
}

export interface SimulatePaymentParams {
  orderId: string;
  method: PaymentMethodType;
  simulateFailure?: boolean;
  checkoutConsent?: {
    expectedOrderVersion: number;
    expectedTotalMinor: string;
    freightEstimateIds: string[];
  };
}

export interface FreightEstimateRequest {
  supplierGroups: SupplierCartGroup[];
  deliveryDestination: string;
}

export type CreateRFQParams = Pick<
  RequestForQuote,
  | 'buyerId'
  | 'buyerBusinessName'
  | 'commodity'
  | 'variety'
  | 'targetQuantity'
  | 'unit'
  | 'deliveryDestination'
  | 'targetFulfillmentDate'
  | 'submissionDeadline'
  | 'preferredTerms'
> & { deliveryGate?: ConfirmedPin };

export type SubmitQuoteParams = Omit<
  RFQQuote,
  | 'id'
  | 'rfqId'
  | 'submittedAt'
  | 'status'
  | 'items'
  | 'totalMinor'
  | 'validUntil'
> & {
  pickupGate?: ConfirmedPin;
  items?: {
    rfqItemId: string;
    offeredQuantity: number;
    offeredPricePerUnit: number;
  }[];
};
