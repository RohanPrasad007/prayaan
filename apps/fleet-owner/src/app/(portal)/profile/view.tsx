import { FleetReliability } from '@/features/ratings/FleetReliability';
import React, { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { AlertBox } from '@/components/common/AlertBox';
import { PageLoader } from '@/components/common/PageLoader';
import { ownerService, subscriptionService } from '@/services';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';
import { profileStatusKey } from '@/i18n/profile';
import { authDiagnostic } from '@/lib/auth-diagnostic';
import type { VtLanguage } from '@vt/i18n';
import { RecipientLanguagePreference } from '@vt/ui/components/recipient-language';
import { httpClient } from '@/api/client/httpClient';

export const ProfilePage: React.FC = () => {
  const { t, language } = useVtNamespace('vtFleetProfile');
  const navigate = useNavigate();
  const { signOut, session } = useAuth();
  const [logoutPending, setLogoutPending] = useState(false);
  const [logoutFailed, setLogoutFailed] = useState(false);
  const logoutInFlight = useRef(false);
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const enabled = Boolean(userId && businessId);
  const profileQuery = useQuery({
    queryKey: ['fleet', 'profile', userId, businessId],
    queryFn: async () => {
      const [business, profile, subscription] = await Promise.all([
        ownerService.getBusinessWorkspace(),
        ownerService.getOwnerProfile(),
        subscriptionService.getCurrentSubscription(),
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
    ? (authDiagnostic(profileQuery.error) ?? 'FLEET_PROFILE_UNAVAILABLE')
    : null;
  const status = (value: string) => {
    const key = profileStatusKey(value);
    return key ? t(`statuses.${key}`) : t('unknownStatus');
  };
  const handleSignOut = async () => {
    if (logoutInFlight.current) return;
    logoutInFlight.current = true;
    setLogoutPending(true);
    setLogoutFailed(false);
    try {
      await signOut();
      navigate(ROUTES.LOGIN);
    } catch {
      setLogoutFailed(true);
    } finally {
      logoutInFlight.current = false;
      setLogoutPending(false);
    }
  };
  if (profileQuery.isPending && profileQuery.isFetching)
    return (
      <div
        lang={indianLocales[language]}
        data-testid="profile-page-loading"
        className="space-y-[14px]"
      >
        <PageLoader message={t('loading')} />
      </div>
    );
  return (
    <div
      lang={indianLocales[language]}
      data-testid="profile-page"
      className="space-y-[14px]"
    >
      <h1 className="font-archivo text-[26px] font-bold text-ink">
        {t('title')}
      </h1>
      <RecipientLanguagePreference
        identity={userId}
        save={(language) =>
          httpClient.patch<{ language: VtLanguage }>('/api/v1/me/language', {
            language,
          })
        }
      />
      <Link to="/service-areas" className="underline">
        {t('areas')}
      </Link>
      {!enabled ? (
        <AlertBox variant="error">{t('scopeRequired')}</AlertBox>
      ) : profileQuery.isPending ? (
        <AlertBox variant="error">{t('offline')}</AlertBox>
      ) : null}
      {loadError && (
        <AlertBox variant="error">
          <div className="flex items-center justify-between gap-4">
            <span>
              {profileQuery.data ? t('stale') : t('loadFailed')}{' '}
              <code>{loadError}</code>
            </span>
            <button
              type="button"
              onClick={() => void profileQuery.refetch()}
              disabled={profileQuery.isFetching}
              className="underline"
            >
              {profileQuery.isFetching ? t('loading') : t('retry')}
            </button>
          </div>
        </AlertBox>
      )}
      {profileQuery.data && (
        <div className="grid grid-cols-1 gap-[14px] lg:grid-cols-2">
          <div className="rounded-card border border-line bg-white p-6">
            <h2 className="mb-3 font-archivo text-[20px] font-extrabold uppercase">
              {t('business')}
            </h2>
            <p className="font-archivo text-[16px] font-bold">
              {business?.name}
            </p>
            <p className="font-mono text-xs text-ink-muted">
              {business?.publicRef} ·{' '}
              {business?.status ? status(business.status) : t('unknownStatus')}
            </p>
          </div>
          <div className="rounded-card border border-line bg-white p-6">
            <h2 className="mb-3 font-archivo text-[20px] font-extrabold uppercase">
              {t('account')}
            </h2>
            <p className="font-archivo text-[16px] font-bold">
              {profile?.displayName}
            </p>
            <p className="font-mono text-xs text-ink-muted">
              {profile?.email || t('noEmail')}
            </p>
            <p className="font-mono text-xs text-ink-muted">
              {profile?.phoneE164 || t('noPhone')}
            </p>
          </div>
          <div className="rounded-card border border-line bg-white p-6">
            <h2 className="mb-3 font-archivo text-[20px] font-extrabold uppercase">
              {t('subscription')}
            </h2>
            <p className="font-archivo text-[16px] font-bold">
              {subscription?.status
                ? status(subscription.status)
                : t('noSubscription')}
            </p>
            <Link
              to={ROUTES.SUBSCRIPTION_BILLING}
              className="font-mono text-xs underline"
            >
              {t('billing')}
            </Link>
          </div>
        </div>
      )}
      {enabled && <FleetReliability />}
      {logoutFailed && (
        <AlertBox variant="error">
          {t('signOutFailed')} <code>FLEET_SIGN_OUT_UNCONFIRMED</code>
        </AlertBox>
      )}
      <button
        type="button"
        data-testid="sign-out-btn"
        onClick={handleSignOut}
        disabled={logoutPending}
        className="h-11 rounded-lg border border-transparent bg-[#C52B20] px-8 font-archivo font-extrabold text-white"
      >
        {logoutPending ? t('signingOut') : t('signOut')}
      </button>
    </div>
  );
};
export default ProfilePage;
