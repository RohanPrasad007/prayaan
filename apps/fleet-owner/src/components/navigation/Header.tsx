import React from 'react';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';
import { LanguageSelector } from '@vt/ui/components/language-selector';
import { useLocation, useParams, Link } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { useAuth } from '@/context/AuthContext';
import { Menu, Building2 } from 'lucide-react';

export interface HeaderProps {
  breadcrumbOverride?: React.ReactNode;
  onOpenMobileMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  breadcrumbOverride,
  onOpenMobileMenu,
}) => {
  const { t, language } = useVtNamespace('vtFleetNavigation');
  const location = useLocation();
  const params = useParams<{ id?: string }>();
  const { session } = useAuth();
  const identity = session?.fleetContext;
  const businessName =
    identity?.userId === session?.userId && identity?.state === 'READY'
      ? identity.context?.businessName
      : null;

  const routeId = params?.id ? decodeURIComponent(params.id) : undefined;
  const shortId = routeId
    ? routeId.length > 16
      ? `${routeId.slice(0, 8)}...`
      : routeId
    : undefined;

  const getBreadcrumbs = () => {
    if (breadcrumbOverride) return breadcrumbOverride;

    const path = location.pathname;

    const operationalRoute = path.startsWith(ROUTES.FREIGHT_PAYMENTS)
      ? 'payments'
      : path.startsWith('/service-areas')
        ? 'areas'
        : path.startsWith('/operations/address-changes')
          ? 'gates'
          : null;
    if (operationalRoute)
      return (
        <>
          {t('workspace')} /{' '}
          <b className="font-bold text-ink">{t(operationalRoute)}</b>
        </>
      );

    if (
      path.includes('/states') ||
      path.includes('design-system') ||
      path.includes('design_system')
    ) {
      return (
        <>
          {t('designSystem')} /{' '}
          <b className="font-bold text-ink">{t('states')}</b>
        </>
      );
    }

    if (
      path.startsWith(ROUTES.TRANSPORT_REQUESTS) ||
      path.startsWith('/transport_request') ||
      path.startsWith('/transport-request')
    ) {
      if (path.includes('/select-vehicle')) {
        return (
          <>
            <Link
              to={ROUTES.TRANSPORT_REQUESTS}
              className="transition-colors hover:text-ink"
            >
              {t('requests')}
            </Link>{' '}
            / {shortId || t('detail')} /{' '}
            <b className="font-bold text-ink">{t('selectVehicle')}</b>
          </>
        );
      }
      if (path.includes('/assign-driver')) {
        return (
          <>
            <Link
              to={ROUTES.TRANSPORT_REQUESTS}
              className="transition-colors hover:text-ink"
            >
              {t('requests')}
            </Link>{' '}
            / {shortId || t('detail')} /{' '}
            <b className="font-bold text-ink">{t('assignDriver')}</b>
          </>
        );
      }
      if (
        path !== ROUTES.TRANSPORT_REQUESTS &&
        path !== '/transport-requests' &&
        path !== '/transport_requests'
      ) {
        return (
          <>
            <Link
              to={ROUTES.TRANSPORT_REQUESTS}
              className="transition-colors hover:text-ink"
            >
              {t('requests')}
            </Link>{' '}
            / <b className="font-bold text-ink">{shortId || t('detail')}</b>
          </>
        );
      }
      return (
        <>
          {t('workspace')} /{' '}
          <b className="font-bold text-ink">{t('transportRequests')}</b>
        </>
      );
    }

    if (path.startsWith(ROUTES.QUOTES)) {
      return (
        <>
          {t('workspace')} / <b className="font-bold text-ink">{t('quotes')}</b>
        </>
      );
    }

    if (path.startsWith(ROUTES.ASSIGNMENTS) || path.startsWith('/assignment')) {
      if (path.includes('/reassign')) {
        return (
          <>
            <Link
              to={ROUTES.ASSIGNMENTS}
              className="transition-colors hover:text-ink"
            >
              {t('assignments')}
            </Link>{' '}
            / {shortId || t('trip')} /{' '}
            <b className="font-bold text-ink">{t('reassign')}</b>
          </>
        );
      }
      if (path.includes('/pooling')) {
        return (
          <>
            <Link
              to={ROUTES.ASSIGNMENTS}
              className="transition-colors hover:text-ink"
            >
              {t('assignments')}
            </Link>{' '}
            / <b className="font-bold text-ink">{t('pooling')}</b>
          </>
        );
      }
      if (path !== ROUTES.ASSIGNMENTS) {
        return (
          <>
            <Link
              to={ROUTES.ASSIGNMENTS}
              className="transition-colors hover:text-ink"
            >
              {t('assignments')}
            </Link>{' '}
            / <b className="font-bold text-ink">{shortId || t('detail')}</b>
          </>
        );
      }
      return (
        <>
          {t('workspace')} /{' '}
          <b className="font-bold text-ink">{t('assignmentsTrips')}</b>
        </>
      );
    }

    if (path.startsWith(ROUTES.VEHICLES)) {
      if (path.includes('/add')) {
        return (
          <>
            <Link
              to={ROUTES.VEHICLES}
              className="transition-colors hover:text-ink"
            >
              {t('vehicles')}
            </Link>{' '}
            / <b className="font-bold text-ink">{t('addVehicle')}</b>
          </>
        );
      }
      if (path.includes('/availability')) {
        return (
          <>
            <Link
              to={ROUTES.VEHICLES}
              className="transition-colors hover:text-ink"
            >
              {t('vehicles')}
            </Link>{' '}
            / <b className="font-bold text-ink">{t('availability')}</b>
          </>
        );
      }
      if (path.includes('/upload')) {
        return (
          <>
            <Link
              to={ROUTES.VEHICLES}
              className="transition-colors hover:text-ink"
            >
              {t('vehicles')}
            </Link>{' '}
            / {shortId || t('vehicle')} /{' '}
            <b className="font-bold text-ink">{t('upload')}</b>
          </>
        );
      }
      if (path.includes('/edit')) {
        return (
          <>
            <Link
              to={ROUTES.VEHICLES}
              className="transition-colors hover:text-ink"
            >
              {t('vehicles')}
            </Link>{' '}
            / {shortId || t('vehicle')} /{' '}
            <b className="font-bold text-ink">{t('edit')}</b>
          </>
        );
      }
      if (path !== ROUTES.VEHICLES) {
        return (
          <>
            <Link
              to={ROUTES.VEHICLES}
              className="transition-colors hover:text-ink"
            >
              {t('vehicles')}
            </Link>{' '}
            / <b className="font-bold text-ink">{shortId || t('detail')}</b>
          </>
        );
      }
      return (
        <>
          {t('workspace')} /{' '}
          <b className="font-bold text-ink">{t('vehicles')}</b>
        </>
      );
    }

    if (path.startsWith(ROUTES.DRIVERS) || path.startsWith('/driver')) {
      if (path !== ROUTES.DRIVERS && path !== '/drivers') {
        return (
          <>
            <Link
              to={ROUTES.DRIVERS}
              className="transition-colors hover:text-ink"
            >
              {t('drivers')}
            </Link>{' '}
            / <b className="font-bold text-ink">{shortId || t('profile')}</b>
          </>
        );
      }
      return (
        <>
          {t('workspace')} /{' '}
          <b className="font-bold text-ink">{t('drivers')}</b>
        </>
      );
    }

    if (path === ROUTES.NOTIFICATIONS) {
      return (
        <>
          {t('workspace')} /{' '}
          <b className="font-bold text-ink">{t('notifications')}</b>
        </>
      );
    }

    if (
      path.startsWith(ROUTES.SUBSCRIPTION) ||
      path.startsWith('/subscriptions') ||
      path.startsWith('/subscription') ||
      path.startsWith('/checkout') ||
      path.startsWith('/result') ||
      path.startsWith('/guard') ||
      path.startsWith('/billing')
    ) {
      if (
        path.includes('/billing') ||
        path === '/subscriptions' ||
        path === '/subscriptions/' ||
        path === '/billing'
      ) {
        return (
          <>
            <Link
              to={ROUTES.SUBSCRIPTION}
              className="transition-colors hover:text-ink"
            >
              {t('subscription')}
            </Link>{' '}
            / <b className="font-bold text-ink">{t('billing')}</b>
          </>
        );
      }
      if (path.includes('/locked') || path.includes('/guard')) {
        return (
          <>
            {t('guard')} /{' '}
            <b className="font-bold text-ink">{t('lockedState')}</b>
          </>
        );
      }
      if (path.includes('/result') || path === '/result') {
        return (
          <>
            <Link
              to={ROUTES.SUBSCRIPTION}
              className="transition-colors hover:text-ink"
            >
              {t('subscription')}
            </Link>{' '}
            / <b className="font-bold text-ink">{t('result')}</b>
          </>
        );
      }
      if (path.includes('/checkout') || path === '/checkout') {
        return (
          <>
            <Link
              to={ROUTES.SUBSCRIPTION}
              className="transition-colors hover:text-ink"
            >
              {t('subscription')}
            </Link>{' '}
            / <b className="font-bold text-ink">{t('checkout')}</b>
          </>
        );
      }
      return (
        <>
          {t('subscription')} /{' '}
          <b className="font-bold text-ink">{t('plan')}</b>
        </>
      );
    }

    if (path === ROUTES.PROFILE) {
      return (
        <>
          {t('workspace')} /{' '}
          <b className="font-bold text-ink">{t('profile')}</b>
        </>
      );
    }

    return (
      <>
        {t('workspace')} /{' '}
        <b className="font-bold text-ink">{t('dashboard')}</b>
      </>
    );
  };

  return (
    <header
      lang={indianLocales[language]}
      className="sticky top-0 z-20 flex min-h-[60px] shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line/80 bg-white/95 px-4 py-2 backdrop-blur-xs lg:px-8"
    >
      <div className="flex min-w-0 items-center gap-3">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label={t('openMenu')}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink hover:bg-surface-subtle lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 font-archivo text-[13px] font-medium text-ink-muted">
          {getBreadcrumbs()}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <LanguageSelector />
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BBF7D0] bg-[#EAF7EE] px-2.5 py-1 font-archivo text-[11px] font-semibold text-[#15803D]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
          {t('workspace')}
        </span>
        {businessName ? (
          <div className="hidden items-center gap-2 rounded-full border border-line bg-surface-subtle px-3 py-1 sm:inline-flex">
            <Building2 className="h-3.5 w-3.5 text-rust" />
            <span className="font-archivo text-[12.5px] font-semibold text-ink">
              {t('fleetName', { name: businessName })}
            </span>
          </div>
        ) : (
          <span role="status">{t('identityUnavailable')}</span>
        )}
      </div>
    </header>
  );
};
