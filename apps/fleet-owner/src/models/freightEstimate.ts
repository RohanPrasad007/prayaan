import { UUID, ISODateString, CurrencyCode, formatINR } from './common';

export type RateCardSource = 'PLATFORM_DEFAULT' | 'CARRIER_AGREEMENT' | 'SPOT_INDEX';

export interface RateCard {
  id: UUID;
  ownerBusinessId: UUID;
  version: number;
  rateMinorPerKm: number; // e.g. 8500 = ₹85.00/km
  bodyMultiplierBp: number; // basis points: 10000 = 1.0x, 11000 = 1.10x
  source: RateCardSource;
  effectiveAt: ISODateString;
  createdAt: ISODateString;
}

export interface FreightEstimateLineItem {
  id: string;
  label: string;
  amountMinor: number;
  calculationDetails?: string;
  formattedAmount?: string;
}

export interface FreightEstimate {
  id: UUID;
  consignmentId: UUID;
  rateCardId: UUID;
  distanceKm: number;
  distanceMeters: number;
  baseRateMinor: number; // e.g. ₹38,500 = 3850000
  bodyMultiplierBp: number; // e.g. 11000 (1.10x)
  tollsMinor: number; // e.g. ₹2,150 = 215000
  extrasMinor: number; // e.g. ₹800 = 80000
  totalAmountMinor: number; // e.g. ₹45,300 = 4530000
  currency: CurrencyCode;
  source: string; // e.g. "Rate card v0.3"
  acceptedAt?: ISODateString | null;
  createdAt: ISODateString;

  // Breakdown line items for estimate drawer / cards
  lineItems: FreightEstimateLineItem[];
  formattedTotal?: string;
  rateCard?: RateCard;
}

export function createFreightEstimateLineItems(estimate: {
  baseRateMinor: number;
  bodyMultiplierBp: number;
  tollsMinor: number;
  extrasMinor: number;
}): FreightEstimateLineItem[] {
  const multiplier = estimate.bodyMultiplierBp / 10000;
  const bodySubtotal = Math.round(estimate.baseRateMinor * multiplier);

  return [
    {
      id: 'base_rate',
      label: 'Base rate (rate card v0.3)',
      amountMinor: estimate.baseRateMinor,
      formattedAmount: formatINR(estimate.baseRateMinor),
    },
    {
      id: 'body_multiplier',
      label: `Body multiplier ×${multiplier.toFixed(2)}`,
      amountMinor: bodySubtotal,
      formattedAmount: formatINR(bodySubtotal),
    },
    {
      id: 'tolls',
      label: 'Tolls',
      amountMinor: estimate.tollsMinor,
      formattedAmount: formatINR(estimate.tollsMinor),
    },
    {
      id: 'extras',
      label: 'Extras',
      amountMinor: estimate.extrasMinor,
      formattedAmount: formatINR(estimate.extrasMinor),
    },
  ];
}

