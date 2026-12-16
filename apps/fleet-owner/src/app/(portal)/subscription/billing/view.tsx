'use client';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { subscriptionService } from '@/services/subscription.service';
import { ownerService } from '@/services/owner.service';
import { PageLoader } from '@/components/common/PageLoader';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useAuth } from '@/context/AuthContext';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

export const SubscriptionBillingPage: React.FC = () => {
  const vt = useWorkflowMessages();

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
    return <p role="alert">{vt('m2e4bbfbe425d')}</p>;
  }
  if (subscriptionQuery.isPending && subscriptionQuery.isFetching) {
    return (
      <div className="space-y-6" data-testid="subscription-billing-page">
        <PageLoader message={vt('m54f6ee168f73')} />
      </div>
    );
  }

  if (subscriptionQuery.isError && !currentSub) {
    return (
      <p role="alert">
        {vt('ma6b90c52c06c')}{' '}
        <button type="button" onClick={() => void subscriptionQuery.refetch()}>
          {vt('m942087cc2d41')}
        </button>
      </p>
    );
  }

  const isActive = currentSub?.status === 'ACTIVE';

  return (
    <div className="space-y-6" data-testid="subscription-billing-page">
      {subscriptionQuery.isError && (
        <p role="alert">
          {vt('m560712646538')}{' '}
          <button
            type="button"
            onClick={() => void subscriptionQuery.refetch()}
          >
            {vt('m942087cc2d41')}
          </button>
        </p>
      )}
      {workspaceQuery.isError && (
        <p role="alert">
          {vt('mbe6f579242db')}{' '}
          <button type="button" onClick={() => void workspaceQuery.refetch()}>
            {vt('m942087cc2d41')}
          </button>
        </p>
      )}
      {historyQuery.isError && (
        <p role="alert">
          {vt('m8af7fe3f2402')}{' '}
          <button type="button" onClick={() => void historyQuery.refetch()}>
            {vt('m942087cc2d41')}
          </button>
        </p>
      )}
      {/* Title & Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="mb-2 font-archivo text-[26px] leading-tight font-bold tracking-[0.01em] text-ink">
            {vt('m56cbb89d446b')}
          </h1>
          <p className="font-archivo text-[15px] leading-[1.4] font-medium text-ink-muted">
            {vt('m8adac065916a')}
          </p>
        </div>
        {!isActive && (
          <Link
            to={ROUTES.SUBSCRIPTION_CHECKOUT}
            data-testid="subscribe-driver-btn"
            className="flex h-10 shrink-0 cursor-pointer items-center justify-center self-start rounded-btn border border-transparent bg-rust px-4.5 font-archivo text-[13px] font-semibold text-white shadow-xs transition-colors hover:bg-rust-hover sm:self-auto"
          >
            {vt('mcc4d2a09e169')}
          </Link>
        )}
      </div>

      {/* Isolation Disclosure */}
      <div className="flex items-start gap-3 rounded-xl border border-line bg-surface-subtle/70 p-4">
        <span className="mt-0.5 shrink-0 rounded-full bg-ink px-2.5 py-0.5 font-archivo text-[11px] font-semibold text-white">
          {vt('mcb6cc70724de')}
        </span>
        <div className="font-archivo text-[13px] leading-relaxed text-ink-muted">
          <strong>{vt('mdc42d88df7f4')}</strong> {vt('mdee1802d3e5c')}
        </div>
      </div>

      {/* Carrier Subscription Overview Card */}
      <div data-testid="driver-subscriptions-grid">
        <div className="mb-3 font-archivo text-[12px] font-semibold tracking-wider text-ink-muted uppercase">
          {vt('ma4185ad93aa3')}
        </div>

        <div
          data-testid="carrier-subscription-card"
          className="space-y-4 rounded-xl border border-line bg-white p-6 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
            <div>
              <span className="font-archivo text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                {vt('m2fa2968b669b')}
              </span>
              <div className="font-archivo text-[20px] font-bold text-ink">
                {workspace?.name || vt('mc76c65bbcf32')}
              </div>
              <div className="mt-0.5 font-archivo text-[12.5px] text-ink-muted">
                {vt('m3de0315073a1')}{' '}
                <span className="font-mono text-[12px]">
                  {workspace?.id || currentSub?.businessId || '—'}
                </span>
              </div>
            </div>

            <div>
              {isActive ? (
                <span className="inline-block rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-archivo text-[12px] font-semibold text-sage">
                  {vt('mfd932404a162')}
                </span>
              ) : (
                <span className="inline-block rounded-full border border-red-200 bg-red-50 px-3 py-1 font-archivo text-[12px] font-semibold text-red-interlock">
                  {currentSub?.status || vt('m63758c76a8a0')}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 pt-1 font-archivo text-[13px] sm:grid-cols-3">
            <div className="rounded-lg border border-line bg-surface-subtle/60 p-3.5">
              <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                {vt('m638c072e4f3e')}
              </span>
              <span className="font-semibold text-ink">
                {vt('m417203484283')}
              </span>
            </div>
            <div className="rounded-lg border border-line bg-surface-subtle/60 p-3.5">
              <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                {vt('m584ce4adb8d0')}
              </span>
              <span className="font-semibold text-rust tabular-nums">
                {vt('m14bbe830d343')}
              </span>
            </div>
            <div className="rounded-lg border border-line bg-surface-subtle/60 p-3.5">
              <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                {vt('mb252ed966022')}
              </span>
              <span className="font-semibold text-ink">
                {currentSub?.validUntilDisplay ||
                  (isActive ? vt('mf41419fb08be') : '—')}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 font-archivo text-[12.5px] text-ink-muted">
            <span>{vt('m04ff549176a1')}</span>
            {isActive ? (
              <span className="font-mono text-[12px] font-bold text-[#0F5C2B]">
                {vt('m044bf64661ae')}{' '}
                {currentSub?.validUntilDisplay || vt('m616fdd791a2b')}
              </span>
            ) : (
              <Link
                to={ROUTES.SUBSCRIPTION_CHECKOUT}
                className="font-archivo text-[12px] font-bold text-rust uppercase hover:underline"
              >
                {vt('mb716de3899a8')}
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Transaction History Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-mono text-[12px] font-bold tracking-[0.06em] text-ink uppercase">
            {vt('md4e376ba3325')}
          </div>
          <span className="font-mono text-[11px] text-ink-muted">
            {historyQuery.isSuccess
              ? vt('m0ca98e60a2d5', { v0: transactions.length })
              : vt('ma94b424265dd')}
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
                  <th className="px-4 py-3">{vt('m71bf90935fc2')}</th>
                  <th className="px-4 py-3">{vt('m99c40ab40592')}</th>
                  <th className="px-4 py-3">{vt('m28897662ab0f')}</th>
                  <th className="px-4 py-3">{vt('mf89a4e175577')}</th>
                  <th className="px-4 py-3">{vt('m49e96d7cdf58')}</th>
                  <th className="px-4 py-3 text-right">
                    {vt('m920e413c7d41')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y border-line font-archivo text-[13px]">
                {historyQuery.isSuccess && transactions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 text-center font-mono text-[12px] text-ink-muted"
                    >
                      {vt('mb1ffad34496e')}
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
                        {tx.dateDisplay || vt('mf41419fb08be')}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-ink">
                        {vt('m8a9fe6864cba')}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[12px] text-ink-muted">
                        {tx.method}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-bold text-ink">
                        {tx.formattedAmount || vt('m6ea97c53df00')}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {tx.status === 'CONFIRMED' ? (
                          <span className="inline-block rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-archivo text-[11px] font-semibold text-sage">
                            {vt('mfe00b67b6dd1')}
                          </span>
                        ) : tx.status === 'FAILED' ? (
                          <span className="inline-block rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 font-archivo text-[11px] font-semibold text-red-interlock">
                            {vt('m031a8f0f659d')}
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
                      {vt('m3b2e301b03e3')}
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
