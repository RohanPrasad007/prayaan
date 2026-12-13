export interface SubscriptionPlan {
  id: string;
  name: string;
  price: number;
  periodDays: number;
  description: string;
  listingAllowance: number | "unlimited";
  isDemoPlan: true;
}

export interface VendorSubscription {
  subscriptionId: string;
  vendorId: string;
  planId: string;
  status: "active" | "inactive" | "expired" | "pending" | "none";
  startDate: string;
  endDate: string;
  entitlementActive: boolean;
  hasSubscriptionHistory?: boolean;
}

