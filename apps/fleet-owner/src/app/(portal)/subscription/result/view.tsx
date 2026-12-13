import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { subscriptionService } from '@/services/subscription.service';
import { ownerService } from '@/services/owner.service';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useAuth } from '@/context/AuthContext';

export const SubscriptionResultPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const statusParam = searchParams.get('status');
  const refParam = searchParams.get('ref');
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const enabled = Boolean(userId && businessId);
  const workspaceQuery = useQuery({
    queryKey: ['fleet', 'result-workspace', userId, businessId],
    queryFn: () => ownerService.getBusinessWorkspace(),
    enabled,
  });
  const subscriptionQuery = useQuery({
    queryKey: ['fleet', 'result-subscription', userId, businessId],
    queryFn: async () => {
      const [current, records] = await Promise.all([
        subscriptionService.getCurrentSubscription(),
        subscriptionService.getAllSubscriptions(),
      ]);
      return { current, records };
    },
    enabled: enabled && Boolean(refParam),
    refetchOnMount: 'always',
  });
  const historyQuery = useQuery({
    queryKey: ['fleet', 'result-history', userId, businessId],
    queryFn: () => subscriptionService.getPaymentHistory(),
    enabled: enabled && Boolean(refParam),
    refetchOnMount: 'always',
  });
  const transaction = historyQuery.data?.find(
    (tx) => tx.publicRef === refParam,
  );
  // /subscriptions/current is an entitlement projection without a subscription ID.
  // Compare the transaction against the authorized subscription record, never sub-active.
  const subscription = subscriptionQuery.data?.records.find(
    (record) =>
      record.id === transaction?.subscriptionId &&
      record.businessId === businessId,
  );
  const workspaceName = workspaceQuery.data?.name || 'your carrier workspace';
  const isConfirmed =
    statusParam === 'CONFIRMED' &&
    transaction?.status === 'CONFIRMED' &&
    subscriptionQuery.data?.current.status === 'ACTIVE' &&
    subscription?.status === 'ACTIVE' &&
    transaction.subscriptionId === subscription.id;
  const isCancelled =
    statusParam === 'CANCELLED' && transaction?.status === 'CANCELLED';

  if (!enabled) {
    return (
      <p role="alert">
        Select a fleet business and sign in to check this result.
      </p>
    );
  }
  if (refParam && (historyQuery.isPending || subscriptionQuery.isPending)) {
    return <p role="status">Checking the recorded demo transaction...</p>;
  }
  if (historyQuery.isError || subscriptionQuery.isError) {
    return (
      <p role="alert">
        The transaction result could not be verified.{' '}
        <button
          type="button"
          onClick={() => {
            void historyQuery.refetch();
            void subscriptionQuery.refetch();
          }}
        >
          Retry
        </button>
      </p>
    );
  }

  return (
    <div className="space-y-6" data-testid="subscription-result-page">
      {/* Title & Subtitle */}
      <div>
        <h1 className="mb-2 font-archivo text-[26px] leading-tight font-bold tracking-[0.01em] text-ink">
          DEMO SUBSCRIPTION TRANSACTION RESULT
        </h1>
        <p className="font-archivo text-[15px] leading-[1.4] font-medium text-ink-muted">
          Recorded demo transaction for carrier workspace{' '}
          <strong className="text-ink">{workspaceName}</strong>
        </p>
      </div>

      {/* Primary Dynamic Result Card */}
      <div
        className="rounded-xl border border-line bg-white p-8 shadow-xs"
        data-testid="result-primary-card"
      >
        {isConfirmed ? (
          <div className="space-y-4" data-testid="outcome-confirmed">
            <div className="inline-block rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-archivo text-[12px] font-semibold text-sage">
              ✓ Demo Transaction Confirmed
            </div>
            <h2 className="font-archivo text-[26px] leading-snug font-bold tracking-tight text-ink">
              Subscription Active for {workspaceName}
            </h2>
            <p className="max-w-[640px] font-archivo text-[14.5px] leading-relaxed text-ink-muted">
              The carrier fleet subscription has been activated for 30 days.
              Your organization{' '}
              <strong className="font-semibold text-ink">
                {workspaceName}
              </strong>{' '}
              is now fully authorized to register vehicles, invite drivers, and
              accept transport orders.
            </p>

            <div className="my-4 grid grid-cols-1 gap-4 rounded-lg border border-line bg-surface-subtle/60 p-4 font-archivo text-[13px] sm:grid-cols-3">
              <div>
                <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                  Reference
                </span>
                <span className="font-mono font-bold text-ink">
                  {transaction.publicRef}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                  Valid Until
                </span>
                <span className="font-semibold text-ink">
                  {subscription.validUntilDisplay || 'Date unavailable'}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                  Amount Settled
                </span>
                <span className="font-semibold text-ink tabular-nums">
                  {transaction.formattedAmount} (Demo)
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={ROUTES.DASHBOARD}
                data-testid="go-dashboard-btn"
                className="flex h-10.5 cursor-pointer items-center justify-center rounded-btn border border-transparent bg-rust px-5 font-archivo text-[13.5px] font-semibold text-white shadow-xs transition-colors hover:bg-rust-hover"
              >
                Go to Dashboard
              </Link>
              <Link
                to={ROUTES.SUBSCRIPTION_BILLING}
                className="flex h-10.5 cursor-pointer items-center justify-center rounded-btn border border-line bg-white px-5 font-archivo text-[13.5px] font-semibold text-ink transition-colors hover:bg-surface-subtle"
              >
                View Billing Audit
              </Link>
            </div>
          </div>
        ) : isCancelled ? (
          <div className="space-y-4" data-testid="outcome-cancelled">
            <div className="inline-block rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-archivo text-[12px] font-semibold text-amber-delay">
              ⊘ Transaction Cancelled
            </div>
            <h2 className="font-archivo text-[26px] leading-snug font-bold tracking-tight text-ink">
              Payment Session Aborted
            </h2>
            <p className="max-w-[620px] font-archivo text-[14.5px] leading-relaxed text-ink-muted">
              The payment session was cancelled. The subscription for{' '}
              <strong className="font-semibold text-ink">
                {workspaceName}
              </strong>{' '}
              remains inactive. No funds were debited.
            </p>

            <div className="my-4 flex items-center justify-between rounded-lg border border-line bg-surface-subtle/60 p-4 font-archivo text-[13px]">
              <div>
                <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                  Audit Ref
                </span>
                <span className="font-mono font-bold text-ink">
                  {transaction.publicRef}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                  Carrier Status
                </span>
                <span className="font-semibold text-amber-delay">
                  Payment Due
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Link
                to={ROUTES.SUBSCRIPTION_CHECKOUT}
                className="flex h-10.5 cursor-pointer items-center justify-center rounded-btn border border-transparent bg-rust px-5 font-archivo text-[13.5px] font-semibold text-white shadow-xs transition-colors hover:bg-rust-hover"
              >
                Retry Payment
              </Link>
              <Link
                to={ROUTES.SUBSCRIPTION}
                className="flex h-10.5 cursor-pointer items-center justify-center rounded-btn border border-line bg-white px-5 font-archivo text-[13.5px] font-semibold text-ink transition-colors hover:bg-surface-subtle"
              >
                Back to Subscription Plan
              </Link>
            </div>
          </div>
        ) : statusParam === 'FAILED' && transaction?.status === 'FAILED' ? (
          <div className="space-y-4" data-testid="outcome-failed">
            <div className="inline-block rounded-full border border-red-200 bg-red-50 px-3 py-1 font-archivo text-[12px] font-semibold text-red-interlock">
              ✕ Demo Transaction Failed
            </div>
            <h2 className="font-archivo text-[26px] leading-snug font-bold tracking-tight text-ink">
              Subscription Not Activated
            </h2>
            <p className="max-w-[620px] font-archivo text-[14.5px] leading-relaxed text-ink-muted">
              The simulated transaction did not complete. Your carrier workspace
              remains in restricted access mode; no bank payment was attempted.
            </p>

            <div className="flex items-center gap-3 pt-2">
              <Link
                to={ROUTES.SUBSCRIPTION_CHECKOUT}
                className="flex h-10.5 cursor-pointer items-center justify-center rounded-btn border border-transparent bg-rust px-5 font-archivo text-[13.5px] font-semibold text-white shadow-xs transition-colors hover:bg-rust-hover"
              >
                Try Again
              </Link>
            </div>
          </div>
        ) : (
          <div
            className="space-y-4"
            data-testid="outcome-unverified"
            role="alert"
          >
            <h2 className="font-archivo text-[24px] font-bold tracking-tight text-ink">
              Result not verified
            </h2>
            <p className="font-archivo text-[14.5px] text-ink-muted">
              The URL does not match a confirmed transaction and active
              subscription for this fleet business. Check the billing history
              before taking action.
            </p>
            <Link
              to={ROUTES.SUBSCRIPTION_BILLING}
              className="inline-flex font-archivo text-[13.5px] font-semibold text-rust hover:underline"
            >
              View billing history
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default SubscriptionResultPage;
