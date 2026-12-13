import React from 'react';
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

    if (
      path.includes('/states') ||
      path.includes('design-system') ||
      path.includes('design_system')
    ) {
      return (
        <>
          Design System / <b className="font-bold text-ink">States</b>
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
              Requests
            </Link>{' '}
            / {shortId || 'Detail'} /{' '}
            <b className="font-bold text-ink">Select Vehicle</b>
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
              Requests
            </Link>{' '}
            / {shortId || 'Detail'} /{' '}
            <b className="font-bold text-ink">Assign Driver</b>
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
              Requests
            </Link>{' '}
            / <b className="font-bold text-ink">{shortId || 'Detail'}</b>
          </>
        );
      }
      return (
        <>
          Workspace / <b className="font-bold text-ink">Transport Requests</b>
        </>
      );
    }

    if (path.startsWith(ROUTES.QUOTES)) {
      return (
        <>
          Workspace / <b className="font-bold text-ink">Freight Prices</b>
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
              Assignments
            </Link>{' '}
            / {shortId || 'Trip'} /{' '}
            <b className="font-bold text-ink">Reassign</b>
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
              Assignments
            </Link>{' '}
            / <b className="font-bold text-ink">Pooling</b>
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
              Assignments
            </Link>{' '}
            / <b className="font-bold text-ink">{shortId || 'Detail'}</b>
          </>
        );
      }
      return (
        <>
          Workspace / <b className="font-bold text-ink">Assignments & Trips</b>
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
              Vehicles
            </Link>{' '}
            / <b className="font-bold text-ink">Add Vehicle</b>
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
              Vehicles
            </Link>{' '}
            / <b className="font-bold text-ink">Availability</b>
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
              Vehicles
            </Link>{' '}
            / {shortId || 'Vehicle'} /{' '}
            <b className="font-bold text-ink">Upload</b>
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
              Vehicles
            </Link>{' '}
            / {shortId || 'Vehicle'} /{' '}
            <b className="font-bold text-ink">Edit</b>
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
              Vehicles
            </Link>{' '}
            / <b className="font-bold text-ink">{shortId || 'Detail'}</b>
          </>
        );
      }
      return (
        <>
          Workspace / <b className="font-bold text-ink">Vehicles</b>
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
              Drivers
            </Link>{' '}
            / <b className="font-bold text-ink">{shortId || 'Profile'}</b>
          </>
        );
      }
      return (
        <>
          Workspace / <b className="font-bold text-ink">Drivers</b>
        </>
      );
    }

    if (path === ROUTES.NOTIFICATIONS) {
      return (
        <>
          Workspace / <b className="font-bold text-ink">Notifications</b>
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
              Subscription
            </Link>{' '}
            / <b className="font-bold text-ink">Billing</b>
          </>
        );
      }
      if (path.includes('/locked') || path.includes('/guard')) {
        return (
          <>
            Guard / <b className="font-bold text-ink">Locked State</b>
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
              Subscription
            </Link>{' '}
            / <b className="font-bold text-ink">Result</b>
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
              Subscription
            </Link>{' '}
            / <b className="font-bold text-ink">Checkout</b>
          </>
        );
      }
      return (
        <>
          Subscription / <b className="font-bold text-ink">Plan</b>
        </>
      );
    }

    if (path === ROUTES.PROFILE) {
      return (
        <>
          Workspace / <b className="font-bold text-ink">Profile</b>
        </>
      );
    }

    return (
      <>
        Workspace / <b className="font-bold text-ink">Dashboard</b>
      </>
    );
  };

  return (
    <header className="sticky top-0 z-20 flex h-[60px] shrink-0 items-center justify-between border-b border-line/80 bg-white/95 px-4 backdrop-blur-xs lg:px-8">
      <div className="flex items-center gap-3">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink hover:bg-surface-subtle lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}
        <div className="flex items-center gap-1.5 font-archivo text-[13px] font-medium text-ink-muted">
          {getBreadcrumbs()}
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BBF7D0] bg-[#EAF7EE] px-2.5 py-1 font-archivo text-[11px] font-semibold text-[#15803D]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
          Live
        </span>
        {businessName ? (
          <div className="hidden items-center gap-2 rounded-full border border-line bg-surface-subtle px-3 py-1 sm:inline-flex">
            <Building2 className="h-3.5 w-3.5 text-rust" />
            <span className="font-archivo text-[12.5px] font-semibold text-ink">
              Fleet · {businessName}
            </span>
          </div>
        ) : (
          <span role="status">Fleet identity unavailable</span>
        )}
      </div>
    </header>
  );
};
