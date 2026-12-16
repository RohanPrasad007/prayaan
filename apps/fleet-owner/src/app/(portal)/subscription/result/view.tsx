'use client';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { subscriptionService } from '@/services/subscription.service';
import { ownerService } from '@/services/owner.service';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useAuth } from '@/context/AuthContext';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

export const SubscriptionResultPage: React.FC = () => {
  const vt = useWorkflowMessages();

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
  const workspaceName = workspaceQuery.data?.name || vt('m52089985caff');
  const isConfirmed =
    statusParam === 'CONFIRMED' &&
    transaction?.status === 'CONFIRMED' &&
    subscriptionQuery.data?.current.status === 'ACTIVE' &&
    subscription?.status === 'ACTIVE' &&
    transaction.subscriptionId === subscription.id;
  const isCancelled =
    statusParam === 'CANCELLED' && transaction?.status === 'CANCELLED';

  if (!enabled) {
    return <p role="alert">{vt('m8b76f78b0446')}</p>;
  }
  if (refParam && (historyQuery.isPending || subscriptionQuery.isPending)) {
    return <p role="status">{vt('m9852fb3d78fb')}</p>;
  }
  if (historyQuery.isError || subscriptionQuery.isError) {
    return (
      <p role="alert">
        {vt('ma096fbef9f7f')}{' '}
        <button
          type="button"
          onClick={() => {
            void historyQuery.refetch();
            void subscriptionQuery.refetch();
          }}
        >
          {vt('m942087cc2d41')}
        </button>
      </p>
    );
  }

  return (
    <div className="space-y-6" data-testid="subscription-result-page">
      {/* Title & Subtitle */}
      <div>
        <h1 className="mb-2 font-archivo text-[26px] leading-tight font-bold tracking-[0.01em] text-ink">
          {vt('mecbde7e68c5d')}
        </h1>
        <p className="font-archivo text-[15px] leading-[1.4] font-medium text-ink-muted">
          {vt('m287767dc7dc5')}{' '}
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
              {vt('m9e31d31baab4')}
            </div>
            <h2 className="font-archivo text-[26px] leading-snug font-bold tracking-tight text-ink">
              {vt('m033d59507120')} {workspaceName}
            </h2>
            <p className="max-w-[640px] font-archivo text-[14.5px] leading-relaxed text-ink-muted">
              {vt('m4fad3757a6a6')}{' '}
              <strong className="font-semibold text-ink">
                {workspaceName}
              </strong>{' '}
              {vt('m86c9f9991d94')}
            </p>

            <div className="my-4 grid grid-cols-1 gap-4 rounded-lg border border-line bg-surface-subtle/60 p-4 font-archivo text-[13px] sm:grid-cols-3">
              <div>
                <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                  {vt('m71bf90935fc2')}
                </span>
                <span className="font-mono font-bold text-ink">
                  {transaction.publicRef}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                  {vt('mb252ed966022')}
                </span>
                <span className="font-semibold text-ink">
                  {subscription.validUntilDisplay || vt('mf41419fb08be')}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                  {vt('m5905033d2372')}
                </span>
                <span className="font-semibold text-ink tabular-nums">
                  {transaction.formattedAmount} {vt('m46eeb7f94054')}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={ROUTES.DASHBOARD}
                data-testid="go-dashboard-btn"
                className="flex h-10.5 cursor-pointer items-center justify-center rounded-btn border border-transparent bg-rust px-5 font-archivo text-[13.5px] font-semibold text-white shadow-xs transition-colors hover:bg-rust-hover"
              >
                {vt('m73aefc65d247')}
              </Link>
              <Link
                to={ROUTES.SUBSCRIPTION_BILLING}
                className="flex h-10.5 cursor-pointer items-center justify-center rounded-btn border border-line bg-white px-5 font-archivo text-[13.5px] font-semibold text-ink transition-colors hover:bg-surface-subtle"
              >
                {vt('mc6cd32b0c32b')}
              </Link>
            </div>
          </div>
        ) : isCancelled ? (
          <div className="space-y-4" data-testid="outcome-cancelled">
            <div className="inline-block rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-archivo text-[12px] font-semibold text-amber-delay">
              {vt('mafad525cc3b2')}
            </div>
            <h2 className="font-archivo text-[26px] leading-snug font-bold tracking-tight text-ink">
              {vt('mfb14bb5821e2')}
            </h2>
            <p className="max-w-[620px] font-archivo text-[14.5px] leading-relaxed text-ink-muted">
              {vt('m96fc7fcd74e3')}{' '}
              <strong className="font-semibold text-ink">
                {workspaceName}
              </strong>{' '}
              {vt('mea94e26b3afe')}
            </p>

            <div className="my-4 flex items-center justify-between rounded-lg border border-line bg-surface-subtle/60 p-4 font-archivo text-[13px]">
              <div>
                <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                  {vt('m03dea6c3ff49')}
                </span>
                <span className="font-mono font-bold text-ink">
                  {transaction.publicRef}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                  {vt('mc9a5443a691a')}
                </span>
                <span className="font-semibold text-amber-delay">
                  {vt('m63758c76a8a0')}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Link
                to={ROUTES.SUBSCRIPTION_CHECKOUT}
                className="flex h-10.5 cursor-pointer items-center justify-center rounded-btn border border-transparent bg-rust px-5 font-archivo text-[13.5px] font-semibold text-white shadow-xs transition-colors hover:bg-rust-hover"
              >
                {vt('m1d82b1db3b4a')}
              </Link>
              <Link
                to={ROUTES.SUBSCRIPTION}
                className="flex h-10.5 cursor-pointer items-center justify-center rounded-btn border border-line bg-white px-5 font-archivo text-[13.5px] font-semibold text-ink transition-colors hover:bg-surface-subtle"
              >
                {vt('mc85be992da4c')}
              </Link>
            </div>
          </div>
        ) : statusParam === 'FAILED' && transaction?.status === 'FAILED' ? (
          <div className="space-y-4" data-testid="outcome-failed">
            <div className="inline-block rounded-full border border-red-200 bg-red-50 px-3 py-1 font-archivo text-[12px] font-semibold text-red-interlock">
              {vt('md5b9813a8c11')}
            </div>
            <h2 className="font-archivo text-[26px] leading-snug font-bold tracking-tight text-ink">
              {vt('m5cf42f6492d6')}
            </h2>
            <p className="max-w-[620px] font-archivo text-[14.5px] leading-relaxed text-ink-muted">
              {vt('md604e4d54dd4')}
            </p>

            <div className="flex items-center gap-3 pt-2">
              <Link
                to={ROUTES.SUBSCRIPTION_CHECKOUT}
                className="flex h-10.5 cursor-pointer items-center justify-center rounded-btn border border-transparent bg-rust px-5 font-archivo text-[13.5px] font-semibold text-white shadow-xs transition-colors hover:bg-rust-hover"
              >
                {vt('mdf0fe9e00d35')}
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
              {vt('mf66f81fe2f17')}
            </h2>
            <p className="font-archivo text-[14.5px] text-ink-muted">
              {vt('m75ef42974f5a')}
            </p>
            <Link
              to={ROUTES.SUBSCRIPTION_BILLING}
              className="inline-flex font-archivo text-[13.5px] font-semibold text-rust hover:underline"
            >
              {vt('m3e77f175a484')}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default SubscriptionResultPage;
