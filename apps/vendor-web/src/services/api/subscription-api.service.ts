import { vtFetch, getActiveBusinessId, isValidUuid } from '@/lib/api-client';
import { SubscriptionPlan, VendorSubscription } from '@/types/subscription';

export const CONNECTED_DEMO_PLAN: SubscriptionPlan = {
  id: 'BUSINESS_MONTHLY_DEMO',
  name: 'Business Monthly Demo',
  price: 899,
  periodDays: 30,
  description: 'Simulated 30-day business subscription. No real money moves.',
  listingAllowance: 'unlimited',
  isDemoPlan: true,
};

type CurrentSubscriptionResponse = {
  hasActiveSubscription: boolean;
  planId: string | null;
  startsAt: string | null;
  endsAt: string | null;
  status: string | null;
};

export const subscriptionApiService = {
  async getPlans(): Promise<SubscriptionPlan[]> {
    return [CONNECTED_DEMO_PLAN];
  },

  async getCurrentSubscription(vendorId?: string): Promise<VendorSubscription> {
    const bizId =
      vendorId && isValidUuid(vendorId) ? vendorId : getActiveBusinessId();
    if (!isValidUuid(bizId))
      throw new Error('Select a business to view its subscription.');

    const response = await vtFetch<CurrentSubscriptionResponse>(
      '/api/v1/subscriptions/current',
      {
        params: { businessId: bizId },
      },
    );
    const current = response.data;
    const active = current.hasActiveSubscription === true;
    return {
      subscriptionId: active ? `current-${bizId}` : 'sub-none',
      vendorId: bizId,
      planId: current.planId ?? CONNECTED_DEMO_PLAN.id,
      status: active ? 'active' : 'none',
      startDate: current.startsAt ?? '',
      endDate: current.endsAt ?? '',
      entitlementActive: active,
    };
  },
};
