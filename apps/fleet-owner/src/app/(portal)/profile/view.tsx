import { FleetReliability } from '@/features/ratings/FleetRatings';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { AlertBox } from '@/components/common/AlertBox';
import { PageLoader } from '@/components/common/PageLoader';
import { ownerService, subscriptionService } from '@/services';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { BRAND_CONFIG } from '@/config/brand';

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { signOut, session } = useAuth();
  const isApi = true;
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const enabled = !isApi || Boolean(userId && businessId);
  const profileQuery = useQuery({
    queryKey: ['fleet', 'profile', userId, businessId],
    queryFn: async () => {
      if (isApi) {
        const [business, profile, subscription] = await Promise.all([
          ownerService.getBusinessWorkspace(),
          ownerService.getOwnerProfile(),
          subscriptionService.getCurrentSubscription(),
        ]);
        return { business, profile, subscription };
      }
      const [business, profile, subscription] = await Promise.all([
        ownerService.getBusinessWorkspace().catch(() => null),
        ownerService.getOwnerProfile().catch(() => null),
        subscriptionService.getCurrentSubscription().catch(() => null),
      ]);
      return { business, profile, subscription };
    },
    enabled,
    refetchOnMount: 'always',
  });
  const { business, profile, subscription } = profileQuery.data ?? {
    business: null,
    profile: null,
    subscription: null,
  };
  const loadError = profileQuery.isError
    ? profileQuery.error instanceof Error
      ? profileQuery.error.message
      : 'Could not load owner profile.'
    : null;

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate(ROUTES.LOGIN);
    } catch (err) {
      console.error('Sign-out failed:', err);
    }
  };

  if (profileQuery.isPending && profileQuery.isFetching) {
    return (
      <div data-testid="profile-page-loading" className="space-y-[14px]">
        <PageLoader message="Loading owner profile and workspace..." />
      </div>
    );
  }

  if (isApi) {
    return (
      <div data-testid="profile-page" className="space-y-[14px]">
        <h1 className="font-archivo text-[26px] font-bold text-ink">PROFILE</h1>
        <Link to="/service-areas" className="underline">
          Manage confirmed operating bases and directed service corridors
        </Link>
        {!enabled ? (
          <AlertBox variant="error">
            Select a fleet business and sign in to load your profile.
          </AlertBox>
        ) : profileQuery.isPending ? (
          <AlertBox variant="error">
            Profile unavailable while offline. Reconnect and retry.
          </AlertBox>
        ) : null}
        {loadError && (
          <AlertBox variant="error">
            <div className="flex items-center justify-between gap-4">
              <span>Could not load profile: {loadError}</span>
              <button
                type="button"
                onClick={() => void profileQuery.refetch()}
                className="underline"
              >
                Retry
              </button>
            </div>
          </AlertBox>
        )}
        {profileQuery.data && (
          <div className="grid grid-cols-1 gap-[14px] lg:grid-cols-2">
            <div className="rounded-card border border-line bg-white p-6">
              <h2 className="mb-3 font-archivo text-[20px] font-extrabold uppercase">
                Fleet business
              </h2>
              <p className="font-archivo text-[16px] font-bold">
                {business?.name}
              </p>
              <p className="font-mono text-xs text-ink-muted">
                {business?.publicRef} · {business?.status}
              </p>
            </div>
            <div className="rounded-card border border-line bg-white p-6">
              <h2 className="mb-3 font-archivo text-[20px] font-extrabold uppercase">
                Account
              </h2>
              <p className="font-archivo text-[16px] font-bold">
                {profile?.displayName}
              </p>
              <p className="font-mono text-xs text-ink-muted">
                {profile?.email || 'No email on profile'}
              </p>
              <p className="font-mono text-xs text-ink-muted">
                {profile?.phoneE164 || 'No phone on profile'}
              </p>
            </div>
            <div className="rounded-card border border-line bg-white p-6">
              <h2 className="mb-3 font-archivo text-[20px] font-extrabold uppercase">
                Subscription
              </h2>
              <p className="font-archivo text-[16px] font-bold">
                {subscription?.status || 'No active subscription'}
              </p>
              <Link
                to={ROUTES.SUBSCRIPTION_BILLING}
                className="font-mono text-xs underline"
              >
                View billing
              </Link>
            </div>
          </div>
        )}
        {enabled && <FleetReliability />}
        <button
          type="button"
          data-testid="sign-out-btn"
          onClick={handleSignOut}
          className="h-11 rounded-lg border border-transparent bg-[#C52B20] px-8 font-archivo font-extrabold text-white"
        >
          SIGN OUT
        </button>
      </div>
    );
  }

  return (
    <div data-testid="profile-page" className="space-y-5">
      {/* ── Page Header ── */}
      <div>
        <h1 className="m-0 font-archivo text-[28px] leading-[1.2] font-bold tracking-tight text-ink">
          Profile
        </h1>
        <p className="mt-1 mb-2 font-archivo text-[14px] leading-[1.4] font-medium text-ink-muted">
          Owner workspace and session
        </p>
      </div>

      <FleetReliability />
      {/* ── Top Grid: 2 Cards ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Card 1: Workspace */}
        <div className="flex flex-col justify-between rounded-card border border-line bg-white p-6 shadow-sm">
          <div>
            <div className="mb-1 font-mono text-[10.5px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
              Workspace
            </div>
            <h2 className="mb-2 font-archivo text-[22px] leading-tight font-bold tracking-tight text-ink">
              {business?.name ||
                (isApi
                  ? 'Carrier Fleet Workspace'
                  : 'MAHALAXMI TRANSPORT SERVICES')}
            </h2>
            <div className="mb-2">
              <span className="inline-flex items-center rounded-chip border border-sage/30 bg-chip-success-bg px-2.5 py-0.5 font-mono text-[10.5px] font-semibold tracking-[0.06em] text-chip-success-text uppercase">
                {business?.status
                  ? `${business.status} Fleet Owner`
                  : 'Verified Fleet Owner'}
              </span>
            </div>
            <p className="mb-4 font-archivo text-[12.5px] font-medium text-ink-muted">
              Owner account approved by {BRAND_CONFIG.name}.{' '}
              {business?.address?.line1
                ? `${business.address.line1}, ${business.address.city || ''}, ${business.address.state || ''}`
                : isApi
                  ? 'Transport Nagar, Bhubaneswar'
                  : 'Plot 42, Transport Nagar, Bhubaneswar, Odisha'}
              .
            </p>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between border-b border-line/60 py-2">
              <span className="font-archivo text-[13px] font-medium text-ink-muted">
                Owner / Phone
              </span>
              <span className="font-mono text-[13px] font-bold text-ink">
                {profile?.displayName || 'Owner'} ·{' '}
                {profile?.phoneE164 ||
                  session?.phone ||
                  session?.user?.phoneNumber ||
                  '—'}
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="font-archivo text-[13px] font-medium text-ink-muted">
                Fleet Summary
              </span>
              <span className="font-archivo text-[13px] font-bold text-ink">
                {business?.fleetSummary
                  ? `${business.fleetSummary.totalVehicles} vehicles · ${business.fleetSummary.totalDrivers} drivers`
                  : isApi
                    ? '0 vehicles · 0 drivers'
                    : '5 vehicles · 4 drivers'}
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Subscription */}
        <div className="flex flex-col justify-between rounded-card border border-line bg-white p-6 shadow-sm">
          <div>
            <div className="mb-1 font-mono text-[10.5px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
              Subscription
            </div>
            <h2 className="mb-2 font-archivo text-[19px] leading-tight font-bold text-ink">
              Carrier Fleet Plan · ₹899 / month
            </h2>
            <div className="mb-1.5">
              <span
                className={`inline-flex items-center rounded-chip border px-2.5 py-0.5 font-mono text-[10.5px] font-semibold tracking-[0.06em] uppercase ${
                  subscription?.status === 'ACTIVE'
                    ? 'border-sage/30 bg-chip-success-bg text-chip-success-text'
                    : 'border-red-interlock/40 bg-alert-red text-chip-error-text'
                }`}
              >
                {subscription?.status || (isApi ? 'PAYMENT DUE' : 'ACTIVE')}
              </span>
            </div>
            <div className="mb-4 font-archivo text-[12.5px] font-medium text-ink-muted">
              Valid until{' '}
              {subscription?.validUntilDisplay ||
                (subscription?.status === 'ACTIVE'
                  ? 'Date unavailable'
                  : 'Payment required')}
            </div>
          </div>

          <div>
            <Link
              to={ROUTES.SUBSCRIPTION_BILLING}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-btn border border-line bg-white px-6 font-archivo text-[13px] font-bold text-ink no-underline transition-colors hover:bg-surface-subtle"
            >
              View Billing
            </Link>
          </div>
        </div>
      </div>

      {/* ── Sign Out Button ── */}
      <div className="pt-1">
        <button
          type="button"
          data-testid="sign-out-btn"
          onClick={handleSignOut}
          className="inline-flex h-10 cursor-pointer items-center justify-center rounded-btn bg-red-interlock px-7 font-archivo text-[13px] font-bold text-white shadow-sm transition-colors hover:bg-[#991B1B]"
        >
          Sign Out
        </button>
      </div>

      {/* ── Bottom Card: Security ── */}
      <div className="rounded-card border border-line bg-white px-6 py-5 shadow-sm">
        <div className="mb-3 font-mono text-[10.5px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
          Security
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between border-b border-line/60 py-2.5">
            <span className="font-archivo text-[13px] font-medium text-ink-muted">
              Signed in on
            </span>
            <span className="font-mono text-[12px] font-bold text-ink">
              {session?.signedInAt
                ? new Date(session.signedInAt).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'Unavailable'}
            </span>
          </div>

          <div className="flex items-center justify-between py-2.5">
            <span className="font-archivo text-[13px] font-medium text-ink-muted">
              Help &amp; support
            </span>
            <span className="font-mono text-[12px] font-bold text-ink">
              {BRAND_CONFIG.supportEmail}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
