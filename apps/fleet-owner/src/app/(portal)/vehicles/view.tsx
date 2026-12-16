'use client';
import { ApiError } from '@/api/client/apiError';
import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import {
  vehicleService,
  subscriptionService,
  assignmentService,
} from '@/services';
import type { Vehicle, VehicleAvailabilityStatus } from '@/models';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useAuth } from '@/context/AuthContext';
import { StatusBadge } from '@/components';
import {
  resolveVehicleAvailability,
  resolveVehicleVerification,
} from '@/models/statuses';
import { PageLoader } from '@/components/common/PageLoader';
import { Plus, Search, X, RefreshCw } from 'lucide-react';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';
import { useVehicleMessages } from '@/i18n/vehicles';
import { VehicleCapacity } from '@/features/vehicles/VehicleCapacity';
import {
  effectiveAvailability,
  matchingAssignments,
  newestVehicles,
} from '@/features/vehicles/model';
type FilterKey = 'ALL' | VehicleAvailabilityStatus;
const PAGE_SIZE = 6;
const EMPTY: Vehicle[] = [];
export const VehiclesPage: React.FC = () => {
  const vt = useWorkflowMessages(),
    workflowText = useWorkflowPresentation();
  const { t, locale } = useVehicleMessages();
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const enabled = Boolean(userId && businessId);
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    setFilter('ALL');
    setSearchQuery('');
    setPage(1);
  }, [userId, businessId]);
  const vehiclesQuery = useQuery({
    queryKey: ['fleet', 'vehicles', userId, businessId],
    queryFn: () => vehicleService.listVehicles(),
    enabled,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
  const assignmentsQuery = useQuery({
    queryKey: ['fleet', 'vehicle-assignments', userId, businessId],
    queryFn: () => assignmentService.listAssignments(),
    enabled,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
  const subscriptionQuery = useQuery({
    queryKey: ['fleet', 'vehicle-subscription', userId, businessId],
    queryFn: () => subscriptionService.getCurrentSubscription(),
    enabled,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
  const assignments = assignmentsQuery.isSuccess ? assignmentsQuery.data : null;
  const assignmentsLimited = Boolean(assignments && assignments.length >= 100);
  const vehicles = useMemo(
    () => newestVehicles(vehiclesQuery.data ?? EMPTY),
    [vehiclesQuery.data],
  );
  const summary = useMemo(
    () => ({
      total: vehicles.length,
      available: vehicles.filter(
        (v) => effectiveAvailability(v, assignments) === 'AVAILABLE',
      ).length,
      onAssignment: vehicles.filter(
        (v) => effectiveAvailability(v, assignments) === 'ON_ASSIGNMENT',
      ).length,
      unavailable: vehicles.filter((v) =>
        ['UNAVAILABLE', 'MAINTENANCE'].includes(v.status),
      ).length,
    }),
    [vehicles, assignments],
  );
  const filtered = vehicles.filter((v) => {
    const availability = effectiveAvailability(v, assignments);
    if (
      filter === 'UNAVAILABLE'
        ? !['UNAVAILABLE', 'MAINTENANCE'].includes(v.status)
        : filter !== 'ALL' && availability !== filter
    )
      return false;
    const q = searchQuery.trim().toLocaleLowerCase();
    return (
      !q ||
      [
        v.registrationNumber,
        v.categoryName,
        v.bodyType,
        v.associatedDriverName,
        v.makeModel,
        ...matchingAssignments(v, assignments).map((a) => a.driverName),
      ].some((value) => value?.toLocaleLowerCase().includes(q))
    );
  });
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const shown = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const subscribed = subscriptionQuery.data?.status === 'ACTIVE';
  const busy = vehiclesQuery.isFetching || assignmentsQuery.isFetching;
  const refresh = () => {
    void vehiclesQuery.refetch();
    void assignmentsQuery.refetch();
  };
  const n = (value: number) => new Intl.NumberFormat(locale).format(value);
  const clear = () => {
    setSearchQuery('');
    setFilter('ALL');
    setPage(1);
  };
  const secondary =
    'inline-flex min-h-11 items-center text-sm font-semibold text-rust underline underline-offset-4';
  if (!enabled) return <p role="alert">{vt('mefba1b22147e')}</p>;
  if (vehiclesQuery.isPending && vehiclesQuery.isFetching)
    return (
      <div data-testid="vehicles-loading">
        <PageLoader message={vt('me3c7cfdd1417')} />
      </div>
    );
  const accessDenied = [
    vehiclesQuery.error,
    assignmentsQuery.error,
    subscriptionQuery.error,
  ].some(
    (error) => error instanceof ApiError && [401, 403].includes(error.status),
  );
  if (!vehiclesQuery.data || accessDenied)
    return (
      <div
        role="alert"
        className="space-y-3 rounded-card border border-line bg-white p-5"
      >
        {vt('m9b8f2cc8ecd9')}
        <button
          type="button"
          disabled={vehiclesQuery.isFetching}
          onClick={() => {
            refresh();
            if (subscriptionQuery.isError) void subscriptionQuery.refetch();
          }}
          className={secondary}
        >
          {t('retry')}
        </button>
      </div>
    );
  return (
    <div
      lang={locale}
      data-testid="vehicles-page"
      className="min-w-0 space-y-5 font-archivo text-ink"
    >
      <header className="flex flex-col items-start justify-between gap-4 border-b border-line pb-5 sm:flex-row">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {vt('m44a5e5238d51')}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
            {t('scope')}
          </p>
          <p className="text-sm text-ink-muted">
            {t('returned', { total: n(summary.total) })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={refresh}
            className="inline-flex min-h-11 items-center gap-2 rounded-btn border border-line bg-white px-3 text-sm font-semibold disabled:opacity-50"
          >
            <RefreshCw size={16} aria-hidden="true" />
            {t('refresh')}
          </button>
          {subscriptionQuery.isSuccess && (
            <Link
              to={subscribed ? ROUTES.VEHICLE_ADD : ROUTES.SUBSCRIPTION}
              data-testid="add-vehicle-btn"
              className="inline-flex min-h-11 items-center gap-2 rounded-btn bg-rust px-4 text-sm font-semibold text-white no-underline"
            >
              <Plus size={16} aria-hidden="true" />
              {vt('mf10cf1da4518')}
            </Link>
          )}
        </div>
      </header>
      {vehiclesQuery.isError && (
        <div
          role="alert"
          className="rounded-btn border border-amber-delay/40 bg-alert-amber p-4 text-sm"
        >
          {vt('m092c21f5deb3')}{' '}
          <button
            type="button"
            className={secondary}
            onClick={refresh}
            disabled={busy}
          >
            {t('retry')}
          </button>
        </div>
      )}
      {subscriptionQuery.isError && (
        <div
          role="alert"
          className="rounded-btn border border-amber-delay/40 bg-alert-amber p-4 text-sm"
        >
          {vt('ma6b90c52c06c')}{' '}
          <button
            type="button"
            className={secondary}
            onClick={() => void subscriptionQuery.refetch()}
          >
            {t('retry')}
          </button>
        </div>
      )}
      {subscriptionQuery.isSuccess && !subscribed && (
        <div
          data-testid="subscription-warning-banner"
          className="rounded-card border border-amber-delay/40 bg-alert-amber p-4 text-sm"
        >
          {vt('m1eceb14fe915')}{' '}
          <Link className={secondary} to={ROUTES.SUBSCRIPTION}>
            {vt('mdeddaf03ec38')}
          </Link>
        </div>
      )}
      {assignmentsLimited && (
        <p
          role="status"
          className="rounded-btn border border-line bg-white p-4 text-sm"
        >
          {t('assignmentLimit')}
        </p>
      )}
      {assignments === null && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-btn border border-line bg-white p-4 text-sm text-ink-muted"
        >
          <p>
            {assignmentsQuery.isPending
              ? t('checking')
              : t('assignmentUnknown')}
          </p>
          {assignmentsQuery.isError && (
            <button
              type="button"
              onClick={() => void assignmentsQuery.refetch()}
              disabled={assignmentsQuery.isFetching}
              className={secondary}
            >
              {t('retry')}
            </button>
          )}
        </div>
      )}
      <section
        className="space-y-4 rounded-card border border-line bg-white p-4"
        aria-label={t('search')}
      >
        <div className="relative max-w-xl">
          <Search
            className="pointer-events-none absolute top-3.5 left-3 text-ink-muted"
            size={17}
            aria-hidden="true"
          />
          <input
            aria-label={t('search')}
            data-testid="vehicle-search-input"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder={vt('md971f226ffab')}
            className="min-h-11 w-full rounded-btn border border-line bg-white pr-14 pl-10 text-sm focus:ring-2 focus:ring-rust"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label={t('clear')}
              className="absolute top-0 right-1 flex min-h-11 min-w-11 items-center justify-center text-ink-muted"
              onClick={() => {
                setSearchQuery('');
                setPage(1);
              }}
            >
              <X size={17} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: 'ALL', label: 'ALL', count: summary.total },
              {
                key: 'AVAILABLE',
                label: 'AVAILABLE',
                count:
                  assignments && !assignmentsLimited ? summary.available : null,
              },
              {
                key: 'ON_ASSIGNMENT',
                label: 'ON ASSIGNMENT',
                count:
                  assignments && !assignmentsLimited
                    ? summary.onAssignment
                    : null,
              },
              {
                key: 'UNAVAILABLE',
                label: 'UNAVAILABLE',
                count: summary.unavailable,
              },
            ] as const
          ).map((tab) => (
            <button
              type="button"
              key={tab.key}
              aria-pressed={filter === tab.key}
              data-testid={`filter-tab-${tab.key.toLowerCase()}`}
              onClick={() => {
                setFilter(tab.key);
                setPage(1);
              }}
              className={`min-h-11 rounded-btn border px-4 text-sm font-semibold ${filter === tab.key ? 'border-rust bg-rust text-white' : 'border-line bg-white text-ink'}`}
            >
              {workflowText(tab.label)} ·{' '}
              {tab.count === null ? '—' : n(tab.count)}
            </button>
          ))}
        </div>
        <p className="text-sm text-ink-muted">{t('newest')}</p>
      </section>
      {shown.length === 0 ? (
        <section className="space-y-3 rounded-card border border-line bg-white p-6">
          <h2 className="text-lg font-bold">
            {filter !== 'ALL' || searchQuery.trim()
              ? vt('m5cc65ecbd458')
              : vt('m335209f6f632')}
          </h2>
          <p className="text-sm text-ink-muted">
            {filter !== 'ALL' || searchQuery.trim()
              ? vt('m84aaafef8bc0')
              : vt('mea96785f963d')}
          </p>
          {(filter !== 'ALL' || searchQuery) && (
            <button type="button" className={secondary} onClick={clear}>
              {vt('m5776503c1a52')}
            </button>
          )}
        </section>
      ) : (
        <ul data-testid="vehicles-table" className="space-y-4">
          {shown.map((v) => {
            const availability = effectiveAvailability(v, assignments),
              active = matchingAssignments(v, assignments);
            return (
              <li
                key={v.id}
                data-testid={`vehicle-row-${v.registrationNumber}`}
                className="min-w-0 space-y-4 rounded-card border border-line bg-white p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      to={`/vehicles/${encodeURIComponent(v.id)}`}
                      className="inline-flex min-h-11 items-center text-xl font-bold break-all text-rust underline underline-offset-4"
                    >
                      {v.registrationNumber}
                    </Link>
                    <p className="text-sm text-ink-muted">
                      {v.makeModel || v.bodyType || t('unknown')}
                    </p>
                  </div>
                  <Link
                    className={secondary}
                    to={`/vehicles/${encodeURIComponent(v.id)}`}
                  >
                    {t('reviewVehicle')}
                  </Link>
                </div>
                <div className="grid gap-4 border-y border-line py-4 text-sm sm:grid-cols-3">
                  <div>
                    <p className="mb-2 text-ink-muted">{t('approval')}</p>
                    <StatusBadge
                      status={v.verificationStatus}
                      descriptor={resolveVehicleVerification(
                        v.verificationStatus,
                      )}
                    />
                  </div>
                  <div>
                    <p className="mb-2 text-ink-muted">{t('availability')}</p>
                    {availability ? (
                      <StatusBadge
                        status={availability}
                        descriptor={resolveVehicleAvailability(availability)}
                      />
                    ) : (
                      t('statusUnknown')
                    )}
                  </div>
                  <div>
                    <p className="mb-2 text-ink-muted">{t('assignment')}</p>
                    {assignments === null
                      ? t('assignmentUnknown')
                      : active.length === 0
                        ? t('noAssignment')
                        : active.map((a) => (
                            <Link
                              key={a.id}
                              to={`/assignments/${encodeURIComponent(a.id)}`}
                              className={secondary}
                            >
                              {a.publicRef || a.transportRequestRef || a.id}
                            </Link>
                          ))}
                  </div>
                </div>
                <VehicleCapacity vehicle={v} />
                {v.maxCargoLengthM == null && (
                  <Link
                    className={secondary}
                    to={`/vehicles/${encodeURIComponent(v.id)}`}
                  >
                    {t('completeLength')}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {pages > 1 && (
        <nav
          aria-label={vt('mcef5dc71ff41')}
          className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-white p-4 text-sm"
        >
          <span>{t('page', { page: n(currentPage), pages: n(pages) })}</span>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
              className="min-h-11 rounded-btn border border-line px-4 disabled:opacity-40"
            >
              {vt('m964af7caff5d')}
            </button>
            <button
              type="button"
              disabled={currentPage === pages}
              onClick={() => setPage(currentPage + 1)}
              className="min-h-11 rounded-btn border border-line px-4 disabled:opacity-40"
            >
              {vt('m0e9c493a262a')}
            </button>
          </div>
        </nav>
      )}
    </div>
  );
};
export default VehiclesPage;
