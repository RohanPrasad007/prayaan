import type { FreightView } from '@/features/orders/freight-view';
import type { OrderPaymentSummary } from '@/features/orders/payment-summary';
import type { TripResolution } from '@vt/api-contract/consignment-trip';
import { FreightEstimate } from './freight';
import { OrderPaymentRecord } from './payment';
import type { VendorLotPackingProfile } from '@vt/api-contract';

export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'assigned'
  | 'ready_for_dispatch'
  | 'in_transit'
  | 'delivery_pending_confirmation'
  | 'delivered'
  | 'issue_raised'
  | 'cancelled';

export interface OrderItem {
  unitsPerPackSnapshot?: string | null;
  quantityText?: string;
  packingProfiles?: readonly VendorLotPackingProfile[];
  id: string;
  listingId: string;
  productTitle: string;
  supplierId: string;
  supplierName: string;
  quantity: number;
  unit: string;
  pricePerUnit: number;
  subtotal: number;
  // Minor currency units matching data.md table order_items (Difference 2)
  unitPriceMinor?: number | string; // unit_price_minor (int8)
  lineTotalMinor?: number | string; // line_total_minor (int8)
}

export interface SupplierConsignment {
  assignmentView?: import('@/features/orders/assignment').AssignmentView;
  cargoMeasurementSource?: string;
  pickupContact?: import('@/features/contacts/service').ContactSnapshot;
  deliveryContact?: import('@/features/contacts/service').ContactSnapshot;
  backendStatus?: string;
  cargoRequirements?: {
    requiredBodyType?: string;
    requiresRefrigeration?: boolean;
    isHazmat?: boolean;
    maxPackageLengthM?: number;
  };
  version?: number;
  packingVersion?: number;
  consignmentId: string;
  consignmentReference?: string;
  supplierId: string;
  supplierName: string;
  originLocation: string;
  destinationLocation: string;
  items: OrderItem[];
  goodsSubtotal: number;
  freightView?: FreightView;
  allocatedFreight: number | null;
  consignmentTotal: number | null;
  // Minor currency units (Difference 2)
  goodsSubtotalMinor?: number | string;
  allocatedFreightMinor?: number | string | null;
  consignmentTotalMinor?: number | string | null;
  status: OrderStatus;
  loadingCrateCount?: number;
  assignedTruck?: string; // e.g. Tata Intra V30 Gold
  assignedDriverName?: string; // Read-only transport visibility
  assignedDriverPhone?: string;
  sellerDispatch?: any;
  deliveryCodeState?:
    import('@/features/orders/delivery-code-state').DeliveryCodeState | null;
  deliveryReceiptReady?: boolean;
  deliveryReceiptVerifiedAt?: string | null;
  tripId?: string;
  tripResolution?: TripResolution;
  tripStatus?: string;
  tripRef?: string;
  transportRequestRef?: string;
  targetPickupAt?: string;
  scheduledDeliveryAt?: string;
  estimatedDeliveryAt?: string;
  qrSvgUrl?: string;
  isCargoReady?: boolean;
  originDetails?: any;
  destinationDetails?: Record<string, unknown>;
}

export interface OrderTimelineEvent {
  id: string;
  timestamp: string;
  title: string;
  description: string;
  status: OrderStatus;
  location?: string;
  documentRef?: string;
}

export interface AggregateOrder {
  orderId: string; // e.g. ORD-2026-901
  orderReference: string;
  buyerId: string;
  buyerBusinessName: string;
  consignments: SupplierConsignment[];
  aggregateGoodsAmount: number;
  aggregateFreightAmount: number | null;
  freightView?: FreightView;
  landedTotalMinor?: string | null;
  additionalCharges: number; // Defaults to 0 per PRD
  aggregateOrderTotal: number;
  financialScope?: 'BUYER_ORDER' | 'SELLER_GOODS' | 'UNKNOWN';
  paymentSummary?: OrderPaymentSummary | null;
  advanceAmountRequired: number | null; // Buyer-only simulation schedule, never proof of credit
  remainingBalanceAmount: number | null; // Server simulation readback; null when unavailable
  targetPickupAt?: string;
  scheduledDeliveryAt?: string;
  estimatedDeliveryAt?: string;
  // Minor currency units matching data.md table orders (Difference 2)
  goodsSubtotalMinor?: number | string; // goods_subtotal_minor (int8)
  freightTotalMinor?: number | string | null; // freight_total_minor (int8)
  chargesMinor?: number | string; // charges_minor (int8)
  totalMinor?: number | string; // total_minor (int8)
  advanceDueMinor?: number | string; // advance_due_minor (int8)
  status: OrderStatus;
  freightEstimate?: FreightEstimate;
  advancePaymentRecord?: OrderPaymentRecord;
  balancePaymentRecord?: OrderPaymentRecord;
  paymentRecords?: OrderPaymentRecord[];
  journey?: any[];
  sellerDispatch?: any;
  timeline: OrderTimelineEvent[];
  contractTermsRef?: string;
  negotiationThreadId?: string;
  offerId?: string;
  offer_id?: string;
  rfqId?: string;
  cancellationReason?: string;
  issueDescription?: string;
  createdAt: string;
  updatedAt: string;
}
