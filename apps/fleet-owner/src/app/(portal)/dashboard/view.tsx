import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { dashboardStatusKey } from '@/i18n/dashboard';
import { authDiagnostic } from '@/lib/auth-diagnostic';
import { Link, useNavigate } from '@/lib/navigation';
import {
  apiOwnerRepository,
  isValidUuid,
} from '@/api/repositories/apiOwner.repository';
import { ROUTES } from '@/routes/paths';
import { useAuth } from '@/context/AuthContext';
import {
  transportRequestService,
  assignmentService,
  vehicleService,
  documentService,
  subscriptionService,
  ownerService,
} from '@/services';
import { ErrorState } from '@/components/common/states';
import { PageLoader } from '@/components/common/PageLoader';
import { DashboardTrip } from '@/features/dashboard/DashboardTrip';

type Requests = {
  items: Awaited<ReturnType<typeof transportRequestService.listRequests>>;
  summary: Awaited<
    ReturnType<typeof transportRequestService.getRequestSummary>
  >;
};
type Assignments = {
  items: Awaited<ReturnType<typeof assignmentService.listAssignments>>;
  summary: Awaited<ReturnType<typeof assignmentService.getAssignmentSummary>>;
  attention: Awaited<
    ReturnType<typeof assignmentService.getAcknowledgementAttentionSummary>
  >;
};
type DashboardData = {
  business: Awaited<ReturnType<typeof ownerService.getBusinessWorkspace>>;
  requests: Requests | null;
  assignments: Assignments | null;
  fleet: Awaited<
    ReturnType<typeof vehicleService.getLiveAvailabilitySummary>
  > | null;
  documents: Awaited<
    ReturnType<typeof documentService.getAttentionSummary>
  > | null;
  failures: { section: number; code: string }[];
};
const sectionKeys = [
  'pending',
  'tripWatch',
  'availability',
  'docAttention',
] as const;
const surface = 'rounded-card border border-line bg-white p-5 sm:p-6';
const secondary =
  'inline-flex min-h-11 items-center text-sm font-semibold text-rust underline underline-offset-4';

export const DashboardPage: React.FC = () => {
  const { t, language } = useVtNamespace('vtFleetDashboard');
  const locale = indianLocales[language];
  const number = (value: number | undefined) =>
    value === undefined
      ? '—'
      : new Intl.NumberFormat(locale, { maximumFractionDigits: 20 }).format(
          value,
        );
  const status = (value: string) => {
    const key = dashboardStatusKey(value);
    return key ? t(`statuses.${key}`) : t('statusUnavailable');
  };
  const navigate = useNavigate();
  const cache = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const enabled = Boolean(userId && isValidUuid(businessId));
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  const subscriptionQuery = useQuery({
    queryKey: ['fleet', 'dashboard-subscription', userId, businessId],
    queryFn: () => subscriptionService.getCurrentSubscription(),
    enabled,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
  const subscription = subscriptionQuery.data;
  const restricted = Boolean(subscription && subscription.status !== 'ACTIVE');
  const dashboardKey = ['fleet', 'dashboard', userId, businessId];
  const dashboardQuery = useQuery<DashboardData>({
    queryKey: dashboardKey,
    queryFn: async () => {
      const previous = cache.getQueryData<DashboardData>(dashboardKey);
      const assignments = assignmentService.listAssignments();
      const [business, requests, assignmentData, fleet, documents] =
        await Promise.allSettled([
          ownerService.getBusinessWorkspace(),
          transportRequestService.listRequests().then(async (items) => ({
            items,
            summary: await transportRequestService.getRequestSummary(items),
          })),
          assignments.then(async (items) => ({
            items,
            summary: await assignmentService.getAssignmentSummary(items),
            attention:
              await assignmentService.getAcknowledgementAttentionSummary(items),
          })),
          assignments.then((items) =>
            vehicleService.getLiveAvailabilitySummary(items),
          ),
          documentService.getAttentionSummary(),
        ]);
      if (apiOwnerRepository.getActiveBusinessId() !== businessId)
        throw new Error('Fleet business changed');
      if (business.status === 'rejected') throw business.reason;
      return {
        business: business.value,
        requests:
          requests.status === 'fulfilled'
            ? requests.value
            : (previous?.requests ?? null),
        assignments:
          assignmentData.status === 'fulfilled'
            ? assignmentData.value
            : (previous?.assignments ?? null),
        fleet:
          fleet.status === 'fulfilled'
            ? fleet.value
            : (previous?.fleet ?? null),
        documents:
          documents.status === 'fulfilled'
            ? documents.value
            : (previous?.documents ?? null),
        failures: [requests, assignmentData, fleet, documents].flatMap(
          (result, section) =>
            result.status === 'rejected'
              ? [
                  {
                    section,
                    code:
                      authDiagnostic(result.reason) ??
                      'FLEET_DASHBOARD_UNAVAILABLE',
                  },
                ]
              : [],
        ),
      };
    },
    enabled: enabled && subscriptionQuery.isSuccess && !restricted,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
  const data = dashboardQuery.data;
  const incoming =
    data?.requests?.items.filter(
      (r) => r.status === 'NEW' || r.status === 'REVIEWING',
    ) ?? [];
  const summary = data?.assignments?.summary;
  const active = summary
    ? summary.active + summary.awaitingAck + summary.exceptions
    : undefined;
  const overdue = data?.assignments?.attention.overdueAssignments ?? [];
  const docs = data?.documents?.attentionDocuments ?? [];
  const fleet = data?.fleet;
  const failures = data?.failures ?? [];
  const trips =
    data?.assignments?.items
      .filter(
        (a) => !['COMPLETED', 'CANCELLED', 'REASSIGNED'].includes(a.status),
      )
      .sort(
        (a, b) =>
          Number(['DISCREPANCY', 'ACK_OVERDUE'].includes(b.status)) -
          Number(['DISCREPANCY', 'ACK_OVERDUE'].includes(a.status)),
      ) ?? [];
  const attentionKnown = Boolean(
    data?.assignments &&
    data?.documents &&
    !failures.some((f) => f.section === 1 || f.section === 3),
  );
  const queryError = subscriptionQuery.error ?? dashboardQuery.error;
  const error = queryError
    ? (authDiagnostic(queryError) ?? 'FLEET_DASHBOARD_UNAVAILABLE')
    : null;
  const loading =
    (subscriptionQuery.isPending && subscriptionQuery.isFetching) ||
    (dashboardQuery.isPending && dashboardQuery.isFetching);
  const busy = subscriptionQuery.isFetching || dashboardQuery.isFetching;
  useEffect(() => {
    if (!isValidUuid(businessId))
      navigate(ROUTES.ONBOARDING, { replace: true });
    else if (restricted) navigate(ROUTES.SUBSCRIPTION, { replace: true });
  }, [businessId, navigate, restricted]);
  const handleRetry = () => {
    if (!subscriptionQuery.isSuccess) void subscriptionQuery.refetch();
    else void dashboardQuery.refetch();
    void cache.invalidateQueries({
      queryKey: ['fleet', 'dashboard-trip', userId, businessId],
    });
  };
  if (!isValidUuid(businessId))
    return (
      <div
        lang={locale}
        data-testid="dashboard-onboarding-guard"
        className={surface}
      >
        <h1 className="text-xl font-bold">{t('noBusiness')}</h1>
        <p className="my-3 text-sm">{t('onboardingHelp')}</p>
        <Link to={ROUTES.ONBOARDING} className={secondary}>
          {t('onboarding')}
        </Link>
      </div>
    );
  if (restricted)
    return (
      <div lang={locale}>
        <PageLoader message={t('subscriptionLoading')} />
      </div>
    );
  if (loading)
    return (
      <div lang={locale} data-testid="dashboard-loading">
        <PageLoader message={t('loading')} />
      </div>
    );
  if (subscriptionQuery.isError || !data)
    return (
      <div lang={locale} data-testid="dashboard-error-state">
        <ErrorState
          title={t('error')}
          description={`${t('errorHelp')} ${error ?? 'FLEET_DASHBOARD_UNAVAILABLE'}`}
          retryLabel={t('retry')}
          retryingLabel={t('loading')}
          onRetry={handleRetry}
          isRetrying={busy}
        />
      </div>
    );
  return (
    <div
      lang={locale}
      data-testid="dashboard-page"
      className="min-w-0 space-y-5 font-archivo text-ink"
    >
      {error && (
        <div
          role="alert"
          className="rounded-card border border-amber-delay/40 bg-alert-amber p-4 text-sm"
        >
          <p>
            {t('refreshError')} <code>{error}</code>
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={handleRetry}
            className={secondary}
          >
            {t('retry')}
          </button>
        </div>
      )}
      <header className="flex flex-col items-start justify-between gap-4 border-b border-line pb-5 sm:flex-row">
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm font-semibold text-sage">{t('overview')}</p>
          <h1 className="text-2xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-3xl">
            {t('welcome', { name: data.business.name || t('workspace') })}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
            {t('scopeNotice')}
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleRetry}
          className="inline-flex min-h-11 items-center gap-2 rounded-btn border border-line bg-white px-4 text-sm font-semibold disabled:opacity-60"
        >
          <RefreshCw size={16} aria-hidden="true" />
          {busy ? t('loading') : t('refresh')}
        </button>
      </header>
      {offline && (
        <p
          role="status"
          className="rounded-btn border border-amber-delay/40 bg-alert-amber p-4 text-sm"
        >
          {t('offline')}
        </p>
      )}
      {failures.length > 0 && (
        <div
          role="alert"
          data-testid="dashboard-partial-error"
          className="space-y-2 rounded-card border border-amber-delay/40 bg-alert-amber p-4 text-sm"
        >
          <p className="font-semibold">{t('partialHelp')}</p>
          <ul>
            {failures.map((f) => (
              <li key={f.section}>
                {t(sectionKeys[f.section])} · <code>{f.code}</code>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={busy}
            onClick={handleRetry}
            className={secondary}
          >
            {t('retry')}
          </button>
        </div>
      )}
      <section
        aria-labelledby="decisions-title"
        className={`${surface} border-sage/30`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <h2 id="decisions-title" className="text-xl font-bold">
              {t('decisions')}
            </h2>
            <p className="text-sm text-ink-muted">
              {data.requests
                ? t('requests', {
                    count: incoming.length,
                    total: number(incoming.length),
                  })
                : t('requestUnknown')}
            </p>
          </div>
          <Link
            to={ROUTES.TRANSPORT_REQUESTS}
            className="inline-flex min-h-11 items-center gap-2 rounded-btn bg-rust px-5 text-sm font-semibold text-white no-underline hover:bg-primary-hover"
          >
            {t('reviewRequests')}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        {(overdue.length > 0 ||
          (summary?.exceptions ?? 0) > 0 ||
          docs.length > 0) && (
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-3">
            <p className="flex items-center gap-2 text-sm">
              <AlertTriangle size={17} aria-hidden="true" />
              {t('attentionFirst')}
            </p>
            <Link to={ROUTES.ASSIGNMENTS} className={secondary}>
              {t('viewAssignments')}
            </Link>
            <Link to={ROUTES.VEHICLES} className={secondary}>
              {t('compliance')}
            </Link>
          </div>
        )}
      </section>
      {fleet && fleet.total === 0 && (
        <section
          data-testid="dashboard-setup"
          className={`${surface} space-y-3`}
        >
          <h2 className="text-lg font-bold">{t('setupTitle')}</h2>
          <p className="text-sm text-ink-muted">{t('setupHelp')}</p>
          <ol className="grid gap-2 text-sm sm:grid-cols-3">
            <li className="flex items-center gap-2">
              <CheckCircle2 size={17} aria-hidden="true" />
              {t('businessReady')}
            </li>
            <li>
              <Link className={secondary} to={ROUTES.VEHICLE_ADD}>
                {t('setupVehicle')}
              </Link>
            </li>
            <li>
              <Link className={secondary} to={ROUTES.DRIVERS}>
                {t('setupDriver')}
              </Link>
            </li>
          </ol>
        </section>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <section data-testid="kpi-pending-requests" className={surface}>
          <h2 className="text-sm font-semibold text-ink-muted">
            {t('pending')}
          </h2>
          <p
            data-testid="kpi-pending-requests-count"
            className="mt-2 text-3xl font-bold tabular-nums"
          >
            {number(data.requests ? incoming.length : undefined)}
          </p>
          <p className="mt-2 text-sm text-ink-muted">
            {data.requests
              ? t('requestSummary', {
                  new: number(data.requests.summary.newCount),
                  reviewing: number(data.requests.summary.reviewingCount),
                })
              : t('requestUnknown')}
          </p>
        </section>
        <section data-testid="kpi-active-assignments" className={surface}>
          <h2 className="text-sm font-semibold text-ink-muted">
            {t('active')}
          </h2>
          <p
            data-testid="kpi-active-assignments-count"
            className="mt-2 text-3xl font-bold tabular-nums"
          >
            {number(active)}
          </p>
          <p className="mt-2 text-sm text-ink-muted">
            {summary
              ? t('awaiting', { total: number(summary.awaitingAck) })
              : t('tripUnknown')}
          </p>
        </section>
        <section data-testid="kpi-fleet-available" className={surface}>
          <h2 className="text-sm font-semibold text-ink-muted">
            {t('available')}
          </h2>
          <p className="mt-2 text-3xl font-bold tabular-nums">
            <span data-testid="kpi-fleet-available-count">
              {number(fleet?.available)}
            </span>
            <span
              data-testid="kpi-fleet-total-count"
              className="text-xl text-ink-muted"
            >
              /{number(fleet?.total)}
            </span>
          </p>
          <p className="mt-2 text-sm text-ink-muted">
            {fleet
              ? t('fleetSummary', {
                  trip: number(fleet.onAssignment),
                  unavailable: number(fleet.unavailable),
                })
              : t('fleetUnknown')}
          </p>
        </section>
        <section data-testid="kpi-alerts" className={surface}>
          <h2 className="text-sm font-semibold text-ink-muted">
            {t('alerts')}
          </h2>
          <p
            data-testid="kpi-alerts-count"
            className="mt-2 text-3xl font-bold tabular-nums"
          >
            {number(attentionKnown ? overdue.length + docs.length : undefined)}
          </p>
          <p className="mt-2 text-sm text-ink-muted">
            {attentionKnown ? t('attentionScope') : t('attentionUnknown')}
          </p>
        </section>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-3">
        <section
          aria-labelledby="requests-title"
          className={`${surface} min-w-0 lg:col-span-2`}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 id="requests-title" className="text-lg font-bold">
              {t('incoming')}
            </h2>
            <Link to={ROUTES.TRANSPORT_REQUESTS} className={secondary}>
              {t('viewAll')}
            </Link>
          </div>
          {!data.requests ? (
            <p className="text-sm text-ink-muted">{t('requestUnknown')}</p>
          ) : incoming.length === 0 ? (
            <div
              data-testid="empty-requests-state"
              className="space-y-2 rounded-btn bg-surface-subtle p-4 text-sm"
            >
              <p className="font-semibold">{t('noRequests')}</p>
              <p className="text-ink-muted">{t('noRequestsHelp')}</p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {incoming.slice(0, 5).map((r) => (
                <li key={r.id} className="space-y-2 py-4 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      to={`/transport-requests/${encodeURIComponent(r.id)}`}
                      className={`${secondary} break-all`}
                    >
                      {r.displayRef || r.id}
                    </Link>
                    <span className="rounded-chip border border-line bg-surface-subtle px-2 py-1 text-sm">
                      {status(r.status)}
                    </span>
                  </div>
                  <p className="text-sm [overflow-wrap:anywhere]">
                    {r.routeSummary}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-muted">
                    <p>
                      {number(r.cargo.weightTonnes)} t ·{' '}
                      {number(r.cargo.volumeM3)} m³
                    </p>
                    <p className="font-semibold text-ink">
                      {r.formattedEstimate || t('estimateUnavailable')}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section
          aria-labelledby="attention-title"
          className={`${surface} space-y-4`}
        >
          <h2 id="attention-title" className="text-lg font-bold">
            {t('alerts')}
          </h2>
          {overdue.slice(0, 3).map((a) => (
            <div
              key={a.id}
              data-testid="alert-ack-overdue"
              className="space-y-2 rounded-btn border border-amber-delay/40 bg-alert-amber p-4 text-sm"
            >
              <p className="flex items-center gap-2 font-semibold">
                <AlertTriangle size={16} aria-hidden="true" />
                {t('ackOverdue')}
              </p>
              <p className="font-semibold break-words">
                {a.vehicleRegistration} ·{' '}
                {a.transportRequestRef || a.publicRef || a.id}
              </p>
              <p>
                {t('driverAck', { name: a.driverName || t('assignedDriver') })}
              </p>
              <Link
                to={`/assignments/${encodeURIComponent(a.id)}`}
                className={secondary}
              >
                {t('reassign')}
              </Link>
            </div>
          ))}
          {docs.length > 0 && (
            <div
              data-testid="alert-doc-attention"
              className="space-y-2 rounded-btn border border-line bg-surface-subtle p-4 text-sm"
            >
              <p className="font-semibold">
                {t('docs', { count: docs.length, total: number(docs.length) })}
              </p>
              <p className="text-ink-muted">{t('docHelp')}</p>
              <ul className="space-y-2">
                {docs.slice(0, 3).map((d) => (
                  <li key={d.id} className="[overflow-wrap:anywhere]">
                    {d.fileName} · {status(d.verificationStatus)}
                  </li>
                ))}
              </ul>
              <Link to={ROUTES.VEHICLES} className={secondary}>
                {t('compliance')}
              </Link>
            </div>
          )}
          {attentionKnown && overdue.length === 0 && docs.length === 0 && (
            <div data-testid="empty-alerts-state" className="space-y-2 text-sm">
              <p className="font-semibold">{t('noAlerts')}</p>
              <p className="text-ink-muted">{t('noAlertsHelp')}</p>
            </div>
          )}
          {!attentionKnown && (
            <p className="text-sm text-ink-muted">{t('attentionUnknown')}</p>
          )}
        </section>
      </div>
      <section
        aria-labelledby="active-trips-title"
        className={`${surface} space-y-4`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="active-trips-title" className="text-lg font-bold">
            {t('tripWatch')}
          </h2>
          <Link to={ROUTES.ASSIGNMENTS} className={secondary}>
            {t('viewAssignments')}
          </Link>
        </div>
        <p className="text-sm leading-relaxed text-ink-muted">
          {t('tripScope')}
        </p>
        {!data.assignments ? (
          <p className="text-sm">{t('tripUnknown')}</p>
        ) : trips.length === 0 ? (
          <p
            data-testid="dashboard-no-active-trips"
            className="text-sm text-ink-muted"
          >
            {t('noTrips')}
          </p>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {trips.slice(0, 4).map((a) => (
              <DashboardTrip
                key={a.id}
                assignment={a}
                actorId={userId}
                businessId={businessId}
              />
            ))}
          </div>
        )}
      </section>
      <section
        aria-labelledby="availability-title"
        className={`${surface} space-y-4`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="availability-title" className="text-lg font-bold">
            {t('availability')}
          </h2>
          <Link to={ROUTES.VEHICLES} className={secondary}>
            {t('viewFleet')}
          </Link>
        </div>
        {fleet && (
          <p
            data-testid="dashboard-compliance-count"
            className="text-sm leading-relaxed text-ink-muted"
          >
            {t('complianceCount', {
              total: number(
                fleet.vehicles.filter(
                  (v) => v.verificationStatus !== 'VERIFIED',
                ).length,
              ),
            })}{' '}
            {t('availabilityNotice')}
          </p>
        )}
        {!fleet ? (
          <p className="text-sm text-ink-muted">{t('fleetUnknown')}</p>
        ) : fleet.vehicles.length === 0 ? (
          <div data-testid="empty-fleet-state" className="space-y-2 text-sm">
            <p className="font-semibold">{t('noVehicles')}</p>
            <p className="text-ink-muted">{t('noVehiclesHelp')}</p>
          </div>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {fleet.vehicles.slice(0, 6).map((v) => (
              <li
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-btn border border-line p-3 text-sm"
              >
                <Link
                  to={`/vehicles/${encodeURIComponent(v.id)}`}
                  className={`${secondary} break-all`}
                >
                  {v.registrationNumber}
                </Link>
                <span>
                  {v.hasConflict ? t('onTrip') : status(v.effectiveStatus)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <details data-testid="kpi-subscription" className={surface}>
        <summary className="min-h-11 cursor-pointer text-sm font-semibold">
          {t('activeSubscription')}
        </summary>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div>
            <p className="font-semibold">{t('plan')}</p>
            <p className="mt-1 text-ink-muted">
              {t('validUntil', {
                date:
                  subscription?.endsAt &&
                  Number.isFinite(Date.parse(subscription.endsAt))
                    ? new Intl.DateTimeFormat(locale, {
                        dateStyle: 'medium',
                        timeZone: 'Asia/Kolkata',
                      }).format(new Date(subscription.endsAt))
                    : t('dateUnavailable'),
              })}
            </p>
          </div>
          <Link to={ROUTES.SUBSCRIPTION_BILLING} className={secondary}>
            {t('billing')}
          </Link>
        </div>
      </details>
    </div>
  );
};
export default DashboardPage;
