import { SupportedUnit } from '@/lib/constants';

export interface NegotiatedItem {
  lotId: string;
  title: string;
  unit: string;
  unitSource: 'snapshot' | 'current' | 'unknown';
  quantity: string;
  unitPriceMinor: string;
  lineTotalMinor: string;
}

export interface CommercialOffer {
  items?: NegotiatedItem[];
  termsAvailable?: boolean;
  expectedVersion?: number;
  id: string; // e.g. off-101
  threadId: string;
  senderId: string;
  senderName: string;
  senderRole: 'buyer' | 'seller';
  proposedPricePerUnit: number;
  proposedQuantity: number;
  unit: SupportedUnit | string;
  // Minor currency units matching data.md table offers / offer_items (Difference 2)
  proposedPricePerUnitMinor?: number; // unit_price_minor (int8)
  totalMinor?: string | number; // exact paise, never an aggregate unit price
  proposedDeliveryLocation?: string;
  paymentTerms: string;
  notes?: string;
  validUntil: string;
  status:
    'pending' | 'countered' | 'accepted' | 'rejected' | 'expired' | 'withdrawn';
  version?: number;
  offeredByPartyId?: string;
  offeredByRole?: 'buyer' | 'seller';
  paymentTermsDescription?: string;
  createdAt: string;
}

export interface ChatMessageItem {
  id: string;
  threadId: string;
  senderId?: string;
  senderRole: 'buyer' | 'seller' | 'system';
  senderName: string;
  text?: string;
  content?: string;
  type?: string;
  offer?: CommercialOffer;
  offerPayload?: CommercialOffer;
  systemEventType?: 'DEAL_LOCKED' | 'INFO' | 'ESCROW_PAID' | 'DISPATCH_READY';
  createdAt: string;
}

export interface NegotiationThread {
  currentItems?: NegotiatedItem[];
  termsAvailable?: boolean;
  version?: number;
  validUntil?: string;
  proposerBusinessId?: string;
  acceptedVersionId?: string;
  rawStatus?: string;
  advancePaymentRecord?: {
    id: string;
    status: string;
    amountMinor: string;
    simulated: boolean;
    reference: string | null;
  };
  id: string; // e.g. neg-th-501
  listingId: string;
  productTitle: string;
  products?: Array<{ lotId: string; title: string; unit: string }>;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  sellerGstin?: string;
  buyerGstin?: string;
  commodityTag?: string;
  productImage?: string;
  originalListingAskingPrice: number;
  unit: SupportedUnit | string;
  status:
    | 'draft'
    | 'open'
    | 'countered'
    | 'agreed'
    | 'accepted'
    | 'closed_rejected'
    | 'rejected'
    | 'withdrawn'
    | 'expired'
    | 'unknown'
    | 'converted_to_order';
  orderId?: string;
  orderPublicRef?: string;
  orderStatus?: string;
  isAdvancePaid?: boolean;
  advanceEscrowPaid?: boolean;
  paymentStatus?: string;
  offers: CommercialOffer[];
  messages?: ChatMessageItem[];
  acceptedTermsVersion?: {
    items?: NegotiatedItem[];
    versionId?: string;
    version?: number;
    totalMinor?: string;
    agreedPricePerUnit: number;
    agreedQuantity: number;
    totalAgreedAmount: number;
    acceptedAt: string;
    offerId: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface RFQItem {
  id: string;
  title: string;
  quantity: number;
  unit: string;
  lotId?: string;
  variety?: string;
  specifications?: Record<string, unknown>;
}
export interface RFQQuoteItem {
  rfqItemId: string;
  title: string;
  unit: string;
  quantity: number;
  unitPriceMinor: string;
  lineTotalMinor: string;
}
export interface RFQQuote {
  items?: RFQQuoteItem[];
  totalMinor?: string;
  validUntil?: string;
  id: string; // e.g. quote-201 or bid-201
  rfqId: string;
  sellerId: string;
  sellerBusinessName: string;
  offeredPricePerUnit: number;
  offeredPricePerUnitMinor?: number; // Minor currency units matching data.md table rfq_bid_items (Difference 2)
  offeredQuantity: number;
  unit: SupportedUnit | string;
  originLocation: string;
  validityDays: number;
  notes?: string;
  isDirectlyComparable: boolean;
  status: 'submitted' | 'accepted' | 'rejected' | 'withdrawn';
  submittedAt: string;
}

// Backward-compatible alias
export type RFQBid = RFQQuote;

export interface RequestForQuote {
  items?: RFQItem[];
  referenceLotId?: string;
  id: string; // e.g. rfq-301
  buyerId: string;
  buyerBusinessName: string;
  commodity: string;
  variety?: string;
  targetQuantity: number;
  unit: SupportedUnit | string;
  deliveryDestination: string;
  targetFulfillmentDate: string;
  submissionDeadline: string;
  preferredTerms?: string;
  status:
    | 'draft'
    | 'open'
    | 'reviewing_bids'
    | 'reviewing_quotes'
    | 'awarded'
    | 'closed'
    | 'cancelled';
  bids: RFQQuote[];
  quotes?: RFQQuote[];
  awardedBidId?: string;
  awardedQuoteId?: string;
  createdAt: string;
  canConvertToOrder?: boolean;
}
