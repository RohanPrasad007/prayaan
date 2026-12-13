import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { subscriptionService } from '@/services/subscription.service';
import { ownerService } from '@/services/owner.service';
import { PageLoader } from '@/components/common/PageLoader';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useAuth } from '@/context/AuthContext';

export const SubscriptionBillingPage: React.FC = () => {
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const enabled = Boolean(userId && businessId);
  const workspaceQuery = useQuery({
    queryKey: ['fleet', 'billing-workspace', userId, businessId],
    queryFn: () => ownerService.getBusinessWorkspace(),
    enabled,
    refetchOnMount: 'always',
  });
  const subscriptionQuery = useQuery({
    queryKey: ['fleet', 'billing-subscription', userId, businessId],
    queryFn: () => subscriptionService.getCurrentSubscription(),
    enabled,
    refetchOnMount: 'always',
  });
  const historyQuery = useQuery({
    queryKey: ['fleet', 'billing-history', userId, businessId],
    queryFn: () => subscriptionService.getPaymentHistory(),
    enabled,
    refetchOnMount: 'always',
  });
  const workspace = workspaceQuery.data;
  const currentSub = subscriptionQuery.data;
  const transactions = historyQuery.data ?? [];

  if (!enabled) {
    return (
      <p role="alert">Select a fleet business and sign in to load billing.</p>
    );
  }
  if (subscriptionQuery.isPending && subscriptionQuery.isFetching) {
    return (
      <div className="space-y-6" data-testid="subscription-billing-page">
        <PageLoader message="Loading billing and subscription audit..." />
      </div>
    );
  }

  if (subscriptionQuery.isError && !currentSub) {
    return (
      <p role="alert">
        Subscription status could not be loaded.{' '}
        <button type="button" onClick={() => void subscriptionQuery.refetch()}>
          Retry
        </button>
      </p>
    );
  }

  const isActive = currentSub?.status === 'ACTIVE';

  return (
    <div className="space-y-6" data-testid="subscription-billing-page">
      {subscriptionQuery.isError && (
        <p role="alert">
          Subscription refresh failed. Showing the last confirmed status.{' '}
          <button
            type="button"
            onClick={() => void subscriptionQuery.refetch()}
          >
            Retry
          </button>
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
      {historyQuery.isError && (
        <p role="alert">
          Payment history could not be loaded.{' '}
          <button type="button" onClick={() => void historyQuery.refetch()}>
            Retry
          </button>
        </p>
      )}
      {/* Title & Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="mb-2 font-archivo text-[26px] leading-tight font-bold tracking-[0.01em] text-ink">
            BILLING &amp; SUBSCRIPTION AUDIT
          </h1>
          <p className="font-archivo text-[15px] leading-[1.4] font-medium text-ink-muted">
            Carrier organization subscription at ₹899 per month · Records
            isolated from freight orders
          </p>
        </div>
        {!isActive && (
          <Link
            to={ROUTES.SUBSCRIPTION_CHECKOUT}
            data-testid="subscribe-driver-btn"
            className="flex h-10 shrink-0 cursor-pointer items-center justify-center self-start rounded-btn border border-transparent bg-rust px-4.5 font-archivo text-[13px] font-semibold text-white shadow-xs transition-colors hover:bg-rust-hover sm:self-auto"
          >
            + Get Plan · ₹899
          </Link>
        )}
      </div>

      {/* Isolation Disclosure */}
      <div className="flex items-start gap-3 rounded-xl border border-line bg-surface-subtle/70 p-4">
        <span className="mt-0.5 shrink-0 rounded-full bg-ink px-2.5 py-0.5 font-archivo text-[11px] font-semibold text-white">
          Isolated Audit
        </span>
        <div className="font-archivo text-[13px] leading-relaxed text-ink-muted">
          <strong>Accounting separation:</strong> These records document SaaS
          subscription licensing fees for the carrier organization workspace.
          They are maintained independently and never mixed with carrier freight
          payouts, shipper transport invoices, or trip fuel logs.
        </div>
      </div>

      {/* Carrier Subscription Overview Card */}
      <div data-testid="driver-subscriptions-grid">
        <div className="mb-3 font-archivo text-[12px] font-semibold tracking-wider text-ink-muted uppercase">
          Active Carrier Workspace Subscription
        </div>

        <div
          data-testid="carrier-subscription-card"
          className="space-y-4 rounded-xl border border-line bg-white p-6 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
            <div>
              <span className="font-archivo text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                Carrier Workspace
              </span>
              <div className="font-archivo text-[20px] font-bold text-ink">
                {workspace?.name || 'Name unavailable'}
              </div>
              <div className="mt-0.5 font-archivo text-[12.5px] text-ink-muted">
                Business ID:{' '}
                <span className="font-mono text-[12px]">
                  {workspace?.id || currentSub?.businessId || '—'}
                </span>
              </div>
            </div>

            <div>
              {isActive ? (
                <span className="inline-block rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-archivo text-[12px] font-semibold text-sage">
                  Active · Licensed
                </span>
              ) : (
                <span className="inline-block rounded-full border border-red-200 bg-red-50 px-3 py-1 font-archivo text-[12px] font-semibold text-red-interlock">
                  {currentSub?.status || 'Payment Due'}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 pt-1 font-archivo text-[13px] sm:grid-cols-3">
            <div className="rounded-lg border border-line bg-surface-subtle/60 p-3.5">
              <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                Plan Tier
              </span>
              <span className="font-semibold text-ink">Carrier Fleet Plan</span>
            </div>
            <div className="rounded-lg border border-line bg-surface-subtle/60 p-3.5">
              <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                Subscription Rate
              </span>
              <span className="font-semibold text-rust tabular-nums">
                ₹899 / month
              </span>
            </div>
            <div className="rounded-lg border border-line bg-surface-subtle/60 p-3.5">
              <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                Valid Until
              </span>
              <span className="font-semibold text-ink">
                {currentSub?.validUntilDisplay ||
                  (isActive ? 'Date unavailable' : '—')}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 font-archivo text-[12.5px] text-ink-muted">
            <span>
              Unlocks unlimited vehicle fleet registrations, driver app
              activation codes, and freight bidding.
            </span>
            {isActive ? (
              <span className="font-mono text-[12px] font-bold text-[#0F5C2B]">
                ✓ 30-Day Plan Active · Renewal available after{' '}
                {currentSub?.validUntilDisplay || 'date unavailable'}
              </span>
            ) : (
              <Link
                to={ROUTES.SUBSCRIPTION_CHECKOUT}
                className="font-archivo text-[12px] font-bold text-rust uppercase hover:underline"
              >
                Get Plan &rarr;
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Transaction History Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-mono text-[12px] font-bold tracking-[0.06em] text-ink uppercase">
            SUBSCRIPTION PAYMENT TRANSACTIONS
          </div>
          <span className="font-mono text-[11px] text-ink-muted">
            {historyQuery.isSuccess
              ? `${transactions.length} records found`
              : 'Records unavailable'}
          </span>
        </div>

        <div
          className="overflow-hidden rounded-xl border border-line bg-white shadow-xs"
          data-testid="transactions-table"
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b-2 border-line bg-sand-canvas/80 font-mono text-[11px] text-ink-muted uppercase">
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Plan / Description</th>
                  <th className="px-4 py-3">Payment Method</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y border-line font-archivo text-[13px]">
                {historyQuery.isSuccess && transactions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 text-center font-mono text-[12px] text-ink-muted"
                    >
                      No subscription transactions recorded yet.
                    </td>
                  </tr>
                ) : historyQuery.isSuccess ? (
                  transactions.map((tx) => (
                    <tr
                      key={tx.id}
                      data-testid={`tx-row-${tx.publicRef || tx.id}`}
                      className="transition-colors hover:bg-sand-canvas/50"
                    >
                      <td className="px-4 py-3.5 font-mono text-[12px] font-bold text-ink">
                        {tx.publicRef || tx.id}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[12px] text-ink-muted">
                        {tx.dateDisplay || 'Date unavailable'}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-ink">
                        Carrier Fleet Plan (30 Days)
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[12px] text-ink-muted">
                        {tx.method}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-bold text-ink">
                        {tx.formattedAmount || 'Amount unavailable'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {tx.status === 'CONFIRMED' ? (
                          <span className="inline-block rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-archivo text-[11px] font-semibold text-sage">
                            Confirmed
                          </span>
                        ) : tx.status === 'FAILED' ? (
                          <span className="inline-block rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 font-archivo text-[11px] font-semibold text-red-interlock">
                            Failed
                          </span>
                        ) : (
                          <span className="inline-block rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-archivo text-[11px] font-semibold text-amber-delay">
                            {tx.status}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-8 text-center">
                      Payment records are unavailable.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SubscriptionBillingPage;
