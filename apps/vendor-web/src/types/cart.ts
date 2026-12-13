export interface CartItemValidationIssue {
  type: 'stock_exceeded' | 'below_minimum' | 'out_of_stock' | 'listing_removed';
  message: string;
  maxAvailable?: number;
}

export interface CartItem {
  offerVersionId?: string;
  unitsPerPack?: string | null;
  supplyMode?: 'STOCKED' | 'ON_DEMAND';
  quantityText?: string;
  id: string; // Unique cart item ID (e.g. cart-item-1)
  listingId: string;
  sellerId: string;
  sellerBusinessName: string;
  title: string;
  commodity: string;
  variety?: string;
  originLocation: string;
  unit: string;
  unitPrice: number; // In INR
  quantity: number;
  minimumOrderQuantity: number;
  availableQuantity: number;
  lineSubtotal: number;
  // Minor currency units (Difference 2 - data.md)
  unitPriceMinor?: number;
  lineSubtotalMinor?: number;
  offerId?: string;
  isNegotiated?: boolean;
  validationIssue?: CartItemValidationIssue;
}

export interface SupplierCartGroup {
  sellerId: string;
  sellerBusinessName: string;
  originLocation: string;
  items: CartItem[];
  supplierGoodsSubtotal: number;
  estimatedAllocatedFreight?: number;
  supplierTotal?: number;
}

export interface CartState {
  items: CartItem[];
  supplierGroups: SupplierCartGroup[];
  totalGoodsAmount: number;
  totalGoodsAmountMinor?: number; // Minor currency units (Difference 2 - data.md)
  itemCount: number;
  updatedAt: string;
}
