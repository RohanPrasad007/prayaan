import { UUID, ISODateString, formatINR } from './common';

export type SubscriptionPlanId = 'owner_plan_monthly' | 'owner_plan_annual';
export type SubscriptionStatus =
  'ACTIVE' | 'TRIAL' | 'EXPIRED' | 'CANCELLED' | 'LOCKED';

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  name: string; // e.g. "Owner Plan"
  priceMinor: number; // e.g. 89900 = ₹899
  formattedPrice: string; // "₹899 / month"
  termDays: number; // 30
  autoRenewal: boolean;
  features: string[];
}

export const OWNER_MONTHLY_PLAN: SubscriptionPlan = {
  id: 'owner_plan_monthly',
  name: 'Owner plan',
  priceMinor: 89900,
  formattedPrice: `${formatINR(89900)} / month`,
  termDays: 30,
  autoRenewal: false,
  features: [
    'Direct booking & verified requests',
    'Unlimited vehicle & driver registrations',
    'Real-time trip milestone alerts',
    'Automated freight calculations',
  ],
};

export const BUSINESS_MONTHLY_PRICE_DISPLAY = '₹899 per business per month';

export const OWNER_ANNUAL_PLAN: SubscriptionPlan = {
  id: 'owner_plan_annual',
  name: 'Owner annual plan',
  priceMinor: 899000,
  formattedPrice: `${formatINR(899000)} / year`,
  termDays: 365,
  autoRenewal: false,
  features: [
    'Direct booking & verified requests',
    'Unlimited vehicle & driver registrations',
    'Real-time trip milestone alerts',
    'Automated freight calculations',
    'Priority operational dispatch support',
    '2 months complimentary savings',
  ],
};

export interface Subscription {
  id: UUID;
  businessId: UUID;
  driverId?: string; // Driver association (PRD 5.20)
  driverName?: string; // Driver name display (PRD 5.20, 5.21)
  planId: SubscriptionPlanId;
  status: SubscriptionStatus;
  startsAt: ISODateString; // e.g. "2026-10-31T00:00:00Z"
  endsAt: ISODateString; // e.g. "2026-11-30T23:59:59Z"
  validUntilDisplay: string; // e.g. "30 Nov 2026"
  isDemo: boolean; // Flag to indicate demo simulated subscription
  autoRenewal: boolean;
  plan: SubscriptionPlan;
  lastPaymentTransactionId?: UUID;
  createdAt: ISODateString;
  updatedAt?: ISODateString;
}
