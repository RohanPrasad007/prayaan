import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { subscriptionService } from '@/services/subscription.service';
import { ownerService } from '@/services/owner.service';
import { PageLoader } from '@/components/common/PageLoader';
import { BRAND_CONFIG } from '@/config/brand';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useAuth } from '@/context/AuthContext';

export const SubscriptionPage: React.FC = () => {
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const enabled = Boolean(userId && businessId);
  const subscriptionQuery = useQuery({
    queryKey: ['fleet', 'subscription', userId, businessId],
    queryFn: () => subscriptionService.getCurrentSubscription(),
    enabled,
    refetchOnMount: 'always',
  });
  const workspaceQuery = useQuery({
    queryKey: ['fleet', 'subscription-workspace', userId, businessId],
    queryFn: () => ownerService.getBusinessWorkspace(),
    enabled,
    refetchOnMount: 'always',
  });
  const currentSubscription = subscriptionQuery.data;
  const workspace = workspaceQuery.data;
  const hasActiveSub = currentSubscription?.status === 'ACTIVE';

  if (!enabled) {
    return (
      <p role="alert">
        Select a fleet business and sign in to load subscription status.
      </p>
    );
  }
  if (subscriptionQuery.isPending && subscriptionQuery.isFetching) {
    return (
      <div className="space-y-6" data-testid="subscription-page">
        <PageLoader message="Loading carrier subscription status..." />
      </div>
    );
  }

  if (subscriptionQuery.isError && !currentSubscription) {
    return (
      <p role="alert">
        Subscription status could not be loaded.{' '}
        <button type="button" onClick={() => void subscriptionQuery.refetch()}>
          Retry
        </button>
      </p>
    );
  }

  return (
    <div className="space-y-6" data-testid="subscription-page">
      {subscriptionQuery.isError && (
        <p role="alert">
          Subscription refresh failed. Showing the last confirmed status.
        </p>
      )}
      {workspaceQuery.isError && (
        <p role="alert">
          Workspace details could not be loaded.{' '}
          <button type="button" onClick={() => void workspaceQuery.refetch()}>
            Retry
          </button>
        </p>
      )}
      <p
        data-testid="demo-disclosure-banner"
        role="note"
        className="rounded-card border border-amber-600 bg-amber-50 p-3 text-sm text-amber-950"
      >
        Demo subscription only. No money is collected, and no official tax
        invoice is issued.
      </p>

      {/* Page Title & Context */}
      <div>
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-subtle px-3 py-1 font-archivo text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
          <span>Fleet Carrier SaaS Licensing</span>
        </div>
        <h1 className="mb-2 font-archivo text-[26px] leading-tight font-bold tracking-tight text-ink">
          Fleet Owner Subscription
        </h1>
        <p className="max-w-[720px] font-archivo text-[14.5px] leading-relaxed text-ink-muted">
          Active carrier organization subscription for{' '}
          <strong className="font-semibold text-ink">
            {workspace?.name || 'Workspace name unavailable'}
          </strong>{' '}
          at <strong className="font-semibold text-ink">₹899 per month</strong>.
          Required to add vehicles, onboard drivers, bid on freight, and
          dispatch loads.
        </p>
      </div>

      {/* Subscription Status Banner */}
      {hasActiveSub ? (
        <div
          data-testid="active-subscription-banner"
          className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/75 p-6 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="rounded-full bg-rust px-3 py-0.5 font-archivo text-[11px] font-semibold text-white">
                Active Carrier Plan
              </span>
              <span className="font-archivo text-[13px] font-semibold text-[#0F5C2B]">
                Workspace licensed &amp; operational
              </span>
            </div>
            <span className="font-archivo text-[13px] text-ink">
              Valid Until:{' '}
              <strong className="font-semibold">
                {currentSubscription?.validUntilDisplay || 'Date unavailable'}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 pt-2 font-archivo text-[13px] text-ink md:grid-cols-2">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#0F5C2B]">✓</span>
              <span>Unlimited Fleet Vehicles &amp; RC Verification</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#0F5C2B]">✓</span>
              <span>Driver Onboarding &amp; Mobile App Activation Codes</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#0F5C2B]">✓</span>
              <span>
                Direct Shipper Transport Requests &amp; Freight Bidding
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#0F5C2B]">✓</span>
              <span>Real-time Trip Milestones &amp; Automated Billing</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              to={ROUTES.SUBSCRIPTION_BILLING}
              className="font-archivo text-[12px] font-extrabold text-[#0F5C2B] uppercase underline hover:text-ink"
            >
              View Subscription Details &amp; Billing History &rarr;
            </Link>
          </div>
        </div>
      ) : (
        <div
          data-testid="paywall-banner"
          className="space-y-3 rounded-card border border-amber-delay/40 bg-alert-amber p-6 shadow-sm"
        >
          <div className="flex items-center gap-2.5">
            <span className="rounded-chip bg-amber-delay px-2.5 py-0.5 font-mono text-[11px] font-bold text-white uppercase">
              Subscription Required
            </span>
            <span className="font-archivo text-[14px] font-bold text-[#854D0E] uppercase">
              Carrier Paywall Active
            </span>
          </div>
          <p className="font-archivo text-[13.5px] leading-relaxed text-ink">
            Your carrier workspace currently does not hold an active
            subscription. Under {BRAND_CONFIG.name} compliance guidelines, an
            active carrier subscription plan is required to register fleet
            vehicles, invite drivers, and accept transport orders.
          </p>
          <div className="pt-1">
            <Link
              to={ROUTES.SUBSCRIPTION_CHECKOUT}
              className="inline-flex items-center gap-2 rounded-btn bg-rust px-5 py-2.5 font-archivo text-[13px] font-bold text-white no-underline shadow-sm transition-colors hover:bg-primary-hover"
            >
              Subscribe Now — ₹899 / month &rarr;
            </Link>
          </div>
        </div>
      )}

      {/* Main 2-Column Section */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        {/* Left Column: Plan Capabilities & Feature Breakdown */}
        <div className="space-y-4 lg:col-span-2">
          <div className="space-y-5 rounded-card border border-line bg-white p-6 shadow-sm">
            <div className="border-b border-line pb-3">
              <div className="font-mono text-[11px] font-semibold tracking-[0.06em] text-ink-muted uppercase">
                Included With Your Subscription
              </div>
              <h2 className="mt-1 font-archivo text-[22px] font-bold text-ink">
                All-Inclusive Carrier Workspace Tier
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5 rounded-btn border border-line/70 bg-surface-subtle/70 p-4">
                <div className="text-[18px]">🚚</div>
                <div className="font-archivo text-[14px] font-bold text-ink">
                  Fleet Vehicle Management
                </div>
                <p className="font-archivo text-xs leading-relaxed text-ink-muted">
                  Register fleet vehicles and upload document records.
                  Verification in this demo is simulated; no official registry
                  is checked.
                </p>
              </div>

              <div className="space-y-1.5 rounded-btn border border-line/70 bg-surface-subtle/70 p-4">
                <div className="text-[18px]">👨‍✈️</div>
                <div className="font-archivo text-[14px] font-bold text-ink">
                  Driver App Activation
                </div>
                <p className="font-archivo text-xs leading-relaxed text-ink-muted">
                  Onboard fleet drivers and generate secure 32-character
                  activation codes for the mobile driver application.
                </p>
              </div>

              <div className="space-y-1.5 rounded-btn border border-line/70 bg-surface-subtle/70 p-4">
                <div className="text-[18px]">📦</div>
                <div className="font-archivo text-[14px] font-bold text-ink">
                  Direct Shipper Requests
                </div>
                <p className="font-archivo text-xs leading-relaxed text-ink-muted">
                  Review available transport requests, cargo specifications, and
                  demo freight terms.
                </p>
              </div>

              <div className="space-y-1.5 rounded-btn border border-line/70 bg-surface-subtle/70 p-4">
                <div className="text-[18px]">⚡</div>
                <div className="font-archivo text-[14px] font-bold text-ink">
                  Real-Time Trip Dispatch
                </div>
                <p className="font-archivo text-xs leading-relaxed text-ink-muted">
                  Review vehicle-to-load fit, trip milestones, and the demo
                  subscription ledger.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Pricing Summary Card */}
        <div className="flex flex-col justify-between space-y-6 rounded-card border border-line bg-white p-6 shadow-sm lg:col-span-1">
          <div>
            <div className="mb-2 font-mono text-[11px] font-semibold tracking-[0.06em] text-ink-muted uppercase">
              Plan Summary
            </div>

            <div className="mb-2 flex items-baseline">
              <span className="font-archivo text-[48px] leading-none font-extrabold tracking-tight text-ink tabular-nums">
                ₹899
              </span>
              <span className="ml-2 font-archivo text-[15px] font-medium text-ink-muted">
                / month
              </span>
            </div>

            <div
              className="mb-4 font-mono text-[12px] font-bold text-rust uppercase"
              data-testid="price-per-business"
            >
              ₹899 per business per month
            </div>

            <div className="my-4 space-y-2.5 border-t border-b border-line py-3.5 font-archivo text-[13px]">
              <div className="flex justify-between">
                <span className="text-ink-muted">Carrier Workspace:</span>
                <span
                  className="max-w-[160px] truncate font-bold text-ink"
                  data-testid="selected-driver-name"
                >
                  {workspace?.name || 'Carrier Fleet Account'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Carrier Status:</span>
                <span className="font-mono font-bold text-ink">
                  {hasActiveSub ? 'ACTIVE' : 'PAYMENT DUE'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Billing Cycle:</span>
                <span className="font-mono text-ink">30 Days</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Total Due:</span>
                <span className="font-mono font-bold text-ink">₹899</span>
              </div>
            </div>

            <p className="mb-4 font-archivo text-[12px] leading-relaxed font-medium text-ink-muted">
              The ₹899 demo plan covers this carrier workspace for 30 days after
              a recorded simulated transaction. No payment or tax invoice is
              issued.
            </p>
          </div>

          <div>
            {hasActiveSub ? (
              <div className="mb-3 space-y-2">
                <div className="w-full rounded-btn border border-sage/30 bg-chip-success-bg p-3 text-center font-archivo">
                  <div className="text-[13px] font-bold text-chip-success-text uppercase">
                    Subscription Active (30 Days)
                  </div>
                  <div className="mt-0.5 font-mono text-[11.5px] text-chip-success-text">
                    Renewal available after{' '}
                    {currentSubscription?.validUntilDisplay ||
                      'Date unavailable'}
                  </div>
                </div>
              </div>
            ) : (
              <Link
                to={ROUTES.SUBSCRIPTION_CHECKOUT}
                data-testid="proceed-checkout-btn"
                className="mb-3 flex h-11 w-full cursor-pointer items-center justify-center rounded-btn bg-rust font-archivo text-[13px] font-bold text-white no-underline shadow-sm transition-colors hover:bg-primary-hover"
              >
                Proceed to Checkout — ₹899
              </Link>
            )}

            <Link
              to={ROUTES.SUBSCRIPTION_BILLING}
              className="flex h-10 w-full cursor-pointer items-center justify-center rounded-btn border border-line bg-white font-archivo text-[12.5px] font-bold text-ink no-underline transition-colors hover:bg-surface-subtle"
            >
              View Billing &amp; History
            </Link>
          </div>
        </div>
      </div>

      {/* Assurance / Clarification Grid */}
      <div className="grid grid-cols-1 gap-6 pt-2 lg:grid-cols-3">
        <div className="rounded-xl border border-line bg-white p-5 shadow-xs">
          <h3 className="mb-1.5 font-archivo text-[14px] font-bold text-ink">
            What does the subscription cover?
          </h3>
          <p className="font-archivo text-[13px] leading-relaxed font-medium text-ink-muted">
            The ₹899/month subscription covers your entire carrier organization,
            giving you full access to register fleet vehicles, onboard drivers,
            and dispatch shipments.
          </p>
        </div>

        <div className="rounded-xl border border-line bg-white p-5 shadow-xs">
          <h3 className="mb-1.5 font-archivo text-[14px] font-bold text-ink">
            How is billing handled?
          </h3>
          <p className="font-archivo text-[13px] leading-relaxed font-medium text-ink-muted">
            Checkout records a simulated transaction. It does not contact a
            bank, UPI provider, or tax invoicing service.
          </p>
        </div>

        <div className="rounded-xl border border-line bg-white p-5 shadow-xs">
          <h3 className="mb-1.5 font-archivo text-[14px] font-bold text-ink">
            Where are invoices stored?
          </h3>
          <p className="font-archivo text-[13px] leading-relaxed font-medium text-ink-muted">
            The Billing tab shows demo transaction records. They are not bank
            receipts or tax invoices.
          </p>
        </div>
      </div>
    </div>
  );
};

export default SubscriptionPage;
