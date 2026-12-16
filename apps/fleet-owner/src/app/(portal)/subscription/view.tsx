'use client';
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
import { useWorkflowMessages } from '@/i18n/workflow-messages';

export const SubscriptionPage: React.FC = () => {
  const vt = useWorkflowMessages();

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
    return <p role="alert">{vt('m1cb0873c61fd')}</p>;
  }
  if (subscriptionQuery.isPending && subscriptionQuery.isFetching) {
    return (
      <div className="space-y-6" data-testid="subscription-page">
        <PageLoader message={vt('m9f9531aed43b')} />
      </div>
    );
  }

  if (subscriptionQuery.isError && !currentSubscription) {
    return (
      <p role="alert">
        {vt('ma6b90c52c06c')}{' '}
        <button type="button" onClick={() => void subscriptionQuery.refetch()}>
          {vt('m942087cc2d41')}
        </button>
      </p>
    );
  }

  return (
    <div className="space-y-6" data-testid="subscription-page">
      {subscriptionQuery.isError && <p role="alert">{vt('m560712646538')}</p>}
      {workspaceQuery.isError && (
        <p role="alert">
          {vt('mbe6f579242db')}{' '}
          <button type="button" onClick={() => void workspaceQuery.refetch()}>
            {vt('m942087cc2d41')}
          </button>
        </p>
      )}
      <p
        data-testid="demo-disclosure-banner"
        role="note"
        className="rounded-card border border-amber-600 bg-amber-50 p-3 text-sm text-amber-950"
      >
        {vt('m25a662f32a13')}
      </p>

      {/* Page Title & Context */}
      <div>
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-subtle px-3 py-1 font-archivo text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
          <span>{vt('mb74b0760ac73')}</span>
        </div>
        <h1 className="mb-2 font-archivo text-[26px] leading-tight font-bold tracking-tight text-ink">
          {vt('m7f6495265b64')}
        </h1>
        <p className="max-w-[720px] font-archivo text-[14.5px] leading-relaxed text-ink-muted">
          {vt('m8d6e8b3a6c26')}{' '}
          <strong className="font-semibold text-ink">
            {workspace?.name || vt('md89dbcc10fd3')}
          </strong>{' '}
          {vt('mb1d6b91b67c2')}{' '}
          <strong className="font-semibold text-ink">
            {vt('m1b3c21824088')}
          </strong>
          {vt('m3f2039ebe161')}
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
                {vt('mad10ec89f576')}
              </span>
              <span className="font-archivo text-[13px] font-semibold text-[#0F5C2B]">
                {vt('ma6928f92aced')}
              </span>
            </div>
            <span className="font-archivo text-[13px] text-ink">
              {vt('m93da7675c228')}{' '}
              <strong className="font-semibold">
                {currentSubscription?.validUntilDisplay || vt('mf41419fb08be')}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 pt-2 font-archivo text-[13px] text-ink md:grid-cols-2">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#0F5C2B]">✓</span>
              <span>{vt('mba14008d0523')}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#0F5C2B]">✓</span>
              <span>{vt('m81bf35fd98af')}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#0F5C2B]">✓</span>
              <span>{vt('me1cf5a0bb817')}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#0F5C2B]">✓</span>
              <span>{vt('m1fea80fafd3f')}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              to={ROUTES.SUBSCRIPTION_BILLING}
              className="font-archivo text-[12px] font-extrabold text-[#0F5C2B] uppercase underline hover:text-ink"
            >
              {vt('mfddfc43068a0')}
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
              {vt('m505c21bdae45')}
            </span>
            <span className="font-archivo text-[14px] font-bold text-[#854D0E] uppercase">
              {vt('m04f34c55a260')}
            </span>
          </div>
          <p className="font-archivo text-[13.5px] leading-relaxed text-ink">
            {vt('m4324ba444bfd')} {BRAND_CONFIG.name} {vt('me44dd1757063')}
          </p>
          <div className="pt-1">
            <Link
              to={ROUTES.SUBSCRIPTION_CHECKOUT}
              className="inline-flex items-center gap-2 rounded-btn bg-rust px-5 py-2.5 font-archivo text-[13px] font-bold text-white no-underline shadow-sm transition-colors hover:bg-primary-hover"
            >
              {vt('m0ce733df0e60')}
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
                {vt('m60c778ec6a3e')}
              </div>
              <h2 className="mt-1 font-archivo text-[22px] font-bold text-ink">
                {vt('m6f8d75731c41')}
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5 rounded-btn border border-line/70 bg-surface-subtle/70 p-4">
                <div className="text-[18px]">🚚</div>
                <div className="font-archivo text-[14px] font-bold text-ink">
                  {vt('m4f81e50ecd4d')}
                </div>
                <p className="font-archivo text-xs leading-relaxed text-ink-muted">
                  {vt('ma70e6b8b0adc')}
                </p>
              </div>

              <div className="space-y-1.5 rounded-btn border border-line/70 bg-surface-subtle/70 p-4">
                <div className="text-[18px]">👨‍✈️</div>
                <div className="font-archivo text-[14px] font-bold text-ink">
                  {vt('m5d60d95e6c44')}
                </div>
                <p className="font-archivo text-xs leading-relaxed text-ink-muted">
                  {vt('mc332c7ac4f63')}
                </p>
              </div>

              <div className="space-y-1.5 rounded-btn border border-line/70 bg-surface-subtle/70 p-4">
                <div className="text-[18px]">📦</div>
                <div className="font-archivo text-[14px] font-bold text-ink">
                  {vt('m2e1c3fc963da')}
                </div>
                <p className="font-archivo text-xs leading-relaxed text-ink-muted">
                  {vt('m212b080d6ba0')}
                </p>
              </div>

              <div className="space-y-1.5 rounded-btn border border-line/70 bg-surface-subtle/70 p-4">
                <div className="text-[18px]">⚡</div>
                <div className="font-archivo text-[14px] font-bold text-ink">
                  {vt('mbcbe45af7aaf')}
                </div>
                <p className="font-archivo text-xs leading-relaxed text-ink-muted">
                  {vt('m487f8516d353')}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Pricing Summary Card */}
        <div className="flex flex-col justify-between space-y-6 rounded-card border border-line bg-white p-6 shadow-sm lg:col-span-1">
          <div>
            <div className="mb-2 font-mono text-[11px] font-semibold tracking-[0.06em] text-ink-muted uppercase">
              {vt('m0c0d9aeee64f')}
            </div>

            <div className="mb-2 flex items-baseline">
              <span className="font-archivo text-[48px] leading-none font-extrabold tracking-tight text-ink tabular-nums">
                ₹899
              </span>
              <span className="ml-2 font-archivo text-[15px] font-medium text-ink-muted">
                {vt('m57cbd84fd6e0')}
              </span>
            </div>

            <div
              className="mb-4 font-mono text-[12px] font-bold text-rust uppercase"
              data-testid="price-per-business"
            >
              {vt('ma4db340cca09')}
            </div>

            <div className="my-4 space-y-2.5 border-t border-b border-line py-3.5 font-archivo text-[13px]">
              <div className="flex justify-between">
                <span className="text-ink-muted">{vt('mdf81db54b2b5')}</span>
                <span
                  className="max-w-[160px] truncate font-bold text-ink"
                  data-testid="selected-driver-name"
                >
                  {workspace?.name || vt('m17d4453eb41f')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">{vt('m39645c6eddb9')}</span>
                <span className="font-mono font-bold text-ink">
                  {hasActiveSub ? vt('m630c2f1c0ee1') : vt('mbad5363d6e4c')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">{vt('m5617297aaa05')}</span>
                <span className="font-mono text-ink">
                  {vt('m4ae21a9bc817')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">{vt('mee06cd080cf9')}</span>
                <span className="font-mono font-bold text-ink">₹899</span>
              </div>
            </div>

            <p className="mb-4 font-archivo text-[12px] leading-relaxed font-medium text-ink-muted">
              {vt('m1a02be4a0d9c')}
            </p>
          </div>

          <div>
            {hasActiveSub ? (
              <div className="mb-3 space-y-2">
                <div className="w-full rounded-btn border border-sage/30 bg-chip-success-bg p-3 text-center font-archivo">
                  <div className="text-[13px] font-bold text-chip-success-text uppercase">
                    {vt('mef7d915b6050')}
                  </div>
                  <div className="mt-0.5 font-mono text-[11.5px] text-chip-success-text">
                    {vt('mc0e90c640d51')}{' '}
                    {currentSubscription?.validUntilDisplay ||
                      vt('mf41419fb08be')}
                  </div>
                </div>
              </div>
            ) : (
              <Link
                to={ROUTES.SUBSCRIPTION_CHECKOUT}
                data-testid="proceed-checkout-btn"
                className="mb-3 flex h-11 w-full cursor-pointer items-center justify-center rounded-btn bg-rust font-archivo text-[13px] font-bold text-white no-underline shadow-sm transition-colors hover:bg-primary-hover"
              >
                {vt('m923c816ff2fe')}
              </Link>
            )}

            <Link
              to={ROUTES.SUBSCRIPTION_BILLING}
              className="flex h-10 w-full cursor-pointer items-center justify-center rounded-btn border border-line bg-white font-archivo text-[12.5px] font-bold text-ink no-underline transition-colors hover:bg-surface-subtle"
            >
              {vt('m010f399e27dc')}
            </Link>
          </div>
        </div>
      </div>

      {/* Assurance / Clarification Grid */}
      <div className="grid grid-cols-1 gap-6 pt-2 lg:grid-cols-3">
        <div className="rounded-xl border border-line bg-white p-5 shadow-xs">
          <h3 className="mb-1.5 font-archivo text-[14px] font-bold text-ink">
            {vt('ma8473631e7e4')}
          </h3>
          <p className="font-archivo text-[13px] leading-relaxed font-medium text-ink-muted">
            {vt('m76e40f3c9e1e')}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-white p-5 shadow-xs">
          <h3 className="mb-1.5 font-archivo text-[14px] font-bold text-ink">
            {vt('m676e216e65e9')}
          </h3>
          <p className="font-archivo text-[13px] leading-relaxed font-medium text-ink-muted">
            {vt('med6a4c5d2df5')}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-white p-5 shadow-xs">
          <h3 className="mb-1.5 font-archivo text-[14px] font-bold text-ink">
            {vt('ma41b688e1d25')}
          </h3>
          <p className="font-archivo text-[13px] leading-relaxed font-medium text-ink-muted">
            {vt('m0af2a4a31f76')}
          </p>
        </div>
      </div>
    </div>
  );
};

export default SubscriptionPage;
