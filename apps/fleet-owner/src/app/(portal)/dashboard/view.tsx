import React, { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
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
import { EmptyState, ErrorState } from '@/components/common/states';
import { PageLoader } from '@/components/common/PageLoader';
import { PrayaanPageBanner } from '@/components/common/PrayaanBrand';
import {
  ClipboardList,
  Route,
  Truck,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const isApi = true;
  const enabled = !isApi || Boolean(userId && isValidUuid(businessId));
  const subscriptionQuery = useQuery({
    queryKey: ['fleet', 'dashboard-subscription', userId, businessId],
    queryFn: () => subscriptionService.getCurrentSubscription(),
    enabled,
    refetchOnMount: 'always',
  });
  const subscription = subscriptionQuery.data ?? null;
  const restricted =
    isApi && Boolean(subscription && subscription.status !== 'ACTIVE');
  const dashboardQuery = useQuery({
    queryKey: ['fleet', 'dashboard', userId, businessId],
    queryFn: async () => {
      const [
        business,
        requests,
        assignmentSummary,
        ackAttention,
        fleetAvailability,
        docAttention,
      ] = await Promise.all([
        ownerService.getBusinessWorkspace(),
        transportRequestService.listRequests(),
        assignmentService.getAssignmentSummary(),
        assignmentService.getAcknowledgementAttentionSummary(),
        vehicleService.getLiveAvailabilitySummary(),
        documentService.getAttentionSummary(),
      ]);
      const requestSummary =
        await transportRequestService.getRequestSummary(requests);
      return {
        business,
        requestSummary,
        incomingRequests: requests.filter(
          (r) => r.status === 'NEW' || r.status === 'REVIEWING',
        ),
        assignmentSummary,
        overdueAssignments: ackAttention.overdueAssignments,
        fleetAvailability,
        attentionDocs: docAttention.attentionDocuments,
      };
    },
    enabled: enabled && subscriptionQuery.isSuccess && !restricted,
    refetchOnMount: 'always',
  });
  const business = dashboardQuery.data?.business ?? null;
  const requestSummary = dashboardQuery.data?.requestSummary ?? {
    total: 0,
    newCount: 0,
    reviewingCount: 0,
    acceptedCount: 0,
    rejectedCount: 0,
  };
  const incomingRequests = dashboardQuery.data?.incomingRequests ?? [];
  const assignmentSummary = dashboardQuery.data?.assignmentSummary ?? {
    total: 0,
    awaitingAck: 0,
    exceptions: 0,
    active: 0,
    completed: 0,
  };
  const overdueAssignments = dashboardQuery.data?.overdueAssignments ?? [];
  const fleetAvailability = dashboardQuery.data?.fleetAvailability ?? {
    total: 0,
    available: 0,
    onAssignment: 0,
    unavailable: 0,
    conflictingCount: 0,
    vehicles: [],
  };
  const attentionDocs = dashboardQuery.data?.attentionDocs ?? [];
  const queryError = subscriptionQuery.error ?? dashboardQuery.error;
  const error =
    queryError instanceof Error
      ? queryError.message
      : queryError
        ? 'Unable to load workspace dashboard data.'
        : null;
  const isLoading =
    (subscriptionQuery.isPending && subscriptionQuery.isFetching) ||
    (dashboardQuery.isPending && dashboardQuery.isFetching);

  useEffect(() => {
    if (isApi && !isValidUuid(businessId)) {
      navigate(ROUTES.ONBOARDING, { replace: true });
    } else if (restricted) {
      navigate(ROUTES.SUBSCRIPTION, { replace: true });
    }
  }, [businessId, isApi, navigate, restricted]);

  const handleRetry = () => {
    void (!subscriptionQuery.isSuccess
      ? subscriptionQuery.refetch()
      : dashboardQuery.refetch());
  };

  // Header display calculations
  const workspaceName = business?.name
    ? business.name
        .toUpperCase()
        .replace(' SERVICES', '')
        .replace(' TRANSPORT', '')
    : true
      ? 'FLEET WORKSPACE'
      : 'MAHALAXMI';
  const pendingRequestsCount =
    requestSummary.newCount + requestSummary.reviewingCount;
  const activeAssignmentsCount =
    assignmentSummary.active +
    assignmentSummary.awaitingAck +
    assignmentSummary.exceptions;
  const totalAlertsCount = overdueAssignments.length + attentionDocs.length;
  const isSubscriptionActive = subscription?.status === 'ACTIVE';

  if (isApi && !isValidUuid(businessId)) {
    return (
      <div
        data-testid="dashboard-onboarding-guard"
        className="mx-auto max-w-[560px] space-y-4 p-8 text-center"
      >
        <div className="rounded-card border border-line bg-white p-8 shadow-md">
          <p className="mb-2 font-mono text-[11px] font-semibold tracking-[0.09em] text-rust uppercase">
            Workspace Setup Required
          </p>
          <h2 className="mb-2 font-archivo text-[22px] font-bold text-ink">
            No Active Fleet Business
          </h2>
          <p className="mb-6 font-archivo text-[13.5px] leading-relaxed text-ink-muted">
            Your account is authenticated, but no registered Fleet Owner
            business was found. Please complete business onboarding to unlock
            your workspace and live freight operations.
          </p>
          <Link
            to={ROUTES.ONBOARDING}
            className="inline-flex h-11 w-full items-center justify-center rounded-btn bg-rust font-archivo text-[13px] font-bold text-white shadow-sm transition-colors hover:bg-primary-hover"
          >
            Complete Onboarding Now &rarr;
          </Link>
        </div>
      </div>
    );
  }

  if (restricted) {
    return <PageLoader message="Opening subscription..." />;
  }

  if (isLoading) {
    return (
      <div
        data-testid="dashboard-loading"
        className="p-8 text-center font-archivo font-extrabold text-ink"
      >
        <PageLoader message="Loading workspace dashboard..." />
      </div>
    );
  }

  // Error state (PRD 1.17: Local data errors are not shown as successful empty data)
  if (subscriptionQuery.isError || (!dashboardQuery.data && !isLoading)) {
    return (
      <div data-testid="dashboard-error-state" className="space-y-4">
        <ErrorState
          title={
            true
              ? 'Unable to load workspace data'
              : 'Failed to resolve local workspace records'
          }
          description={
            error ||
            'Workspace data is unavailable while offline. Reconnect and retry.'
          }
          retryLabel="Retry loading"
          onRetry={handleRetry}
          isRetrying={subscriptionQuery.isFetching || dashboardQuery.isFetching}
        />
      </div>
    );
  }

  return (
    <div data-testid="dashboard-page" className="space-y-5">
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-btn border border-red-interlock/40 bg-alert-red p-3.5 text-sm text-chip-error-text"
        >
          <span>Could not refresh workspace data: {error}</span>
          <button
            type="button"
            onClick={handleRetry}
            disabled={subscriptionQuery.isFetching || dashboardQuery.isFetching}
            className="cursor-pointer font-bold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* ── Prayaan Header Banner ── */}
      <PrayaanPageBanner
        eyebrow="Fleet Operations Overview"
        title={`Good morning, ${workspaceName}`}
        subtitle={`${pendingRequestsCount} request${pendingRequestsCount === 1 ? '' : 's'} need your decision`}
        action={
          <Link
            to={ROUTES.TRANSPORT_REQUESTS}
            className="inline-flex h-10 items-center gap-2 rounded-btn bg-white px-4 font-archivo text-[13px] font-bold text-[#165B33] no-underline shadow-sm transition-colors hover:bg-[#F0F6F2]"
          >
            <span>Review Requests</span>
            <ArrowRight size={15} />
          </Link>
        }
      />

      {/* ── 4 Summary Cards (PRD 1.10, 1.11, 1.12, 1.13, 1.14, 1.15) ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1 — Pending Requests (PRD 1.11) */}
        <div
          data-testid="kpi-pending-requests"
          className="rounded-card border border-line bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <div className="font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
              Pending Requests
            </div>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-btn bg-surface-subtle text-rust">
              <ClipboardList size={16} />
            </span>
          </div>
          <div
            data-testid="kpi-pending-requests-count"
            className="my-2 font-archivo text-[34px] leading-none font-extrabold text-rust tabular-nums"
          >
            {pendingRequestsCount}
          </div>
          <div className="font-archivo text-[12.5px] font-medium text-ink-muted">
            {requestSummary.newCount} new · {requestSummary.reviewingCount}{' '}
            reviewing
          </div>
        </div>

        {/* Card 2 — Active Assignments (PRD 1.12) */}
        <div
          data-testid="kpi-active-assignments"
          className="rounded-card border border-line bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <div className="font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
              Active Assignments
            </div>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-btn bg-surface-subtle text-ink">
              <Route size={16} />
            </span>
          </div>
          <div
            data-testid="kpi-active-assignments-count"
            className="my-2 font-archivo text-[34px] leading-none font-extrabold text-ink tabular-nums"
          >
            {activeAssignmentsCount}
          </div>
          <div className="font-archivo text-[12.5px] font-medium text-ink-muted">
            {assignmentSummary.awaitingAck} awaiting driver ack
          </div>
        </div>

        {/* Card 3 — Fleet Available (PRD 1.13) */}
        <div
          data-testid="kpi-fleet-available"
          className="rounded-card border border-line bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <div className="font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
              Fleet Available
            </div>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-btn bg-surface-subtle text-sage">
              <Truck size={16} />
            </span>
          </div>
          <div className="my-2">
            <span
              data-testid="kpi-fleet-available-count"
              className="font-archivo text-[34px] leading-none font-extrabold text-ink tabular-nums"
            >
              {fleetAvailability.available}
            </span>
            <span
              data-testid="kpi-fleet-total-count"
              className="font-archivo text-[20px] leading-none font-medium text-ink-muted tabular-nums"
            >
              /{fleetAvailability.total}
            </span>
          </div>
          <div className="font-archivo text-[12.5px] font-medium text-ink-muted">
            {fleetAvailability.onAssignment} on trip ·{' '}
            {fleetAvailability.unavailable} unavailable
          </div>
        </div>

        {/* Card 4 — Alerts / Attention (PRD 1.14 & PRD 1.15) */}
        <div
          data-testid="kpi-alerts"
          className="rounded-card border border-line bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <div className="font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
              Alerts &amp; Attention
            </div>
            <span
              className={`inline-flex h-8 w-8 items-center justify-center rounded-btn ${
                totalAlertsCount > 0
                  ? 'bg-alert-red text-red-interlock'
                  : 'bg-chip-success-bg text-sage'
              }`}
            >
              <AlertTriangle size={16} />
            </span>
          </div>
          <div
            data-testid="kpi-alerts-count"
            className={`my-2 font-archivo text-[34px] leading-none font-extrabold tabular-nums ${
              totalAlertsCount > 0 ? 'text-red-interlock' : 'text-sage'
            }`}
          >
            {totalAlertsCount}
          </div>
          <div className="font-archivo text-[12.5px] font-medium text-ink-muted">
            {overdueAssignments.length > 0 &&
              `${overdueAssignments.length} ack overdue`}
            {overdueAssignments.length > 0 && attentionDocs.length > 0 && ' · '}
            {attentionDocs.length > 0 &&
              `${attentionDocs.length} doc attention`}
            {totalAlertsCount === 0 && 'All records clear'}
          </div>
        </div>
      </div>

      {/* ── Subscription Status Cue (PRD 1.16) ── */}
      <div
        data-testid="kpi-subscription"
        className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-white px-5 py-3.5 shadow-sm"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center rounded-chip border px-2.5 py-0.5 font-mono text-[10.5px] font-semibold tracking-[0.06em] uppercase ${
              isSubscriptionActive
                ? 'border-sage/30 bg-chip-success-bg text-chip-success-text'
                : 'border-amber-delay/40 bg-alert-amber text-[#854D0E]'
            }`}
          >
            {isSubscriptionActive ? 'ACTIVE SUBSCRIPTION' : 'PAYMENT REQUIRED'}
          </span>
          <span className="font-archivo text-[13.5px] font-bold text-ink">
            Owner Plan · ₹899 / business / month
          </span>
          <span className="font-archivo text-[12.5px] font-medium text-ink-muted">
            {isSubscriptionActive
              ? `Valid until ${subscription?.validUntilDisplay || 'date unavailable'}`
              : 'Portal access requires an active demo monthly plan (₹899 per business per month)'}
          </span>
        </div>
        <Link
          to={
            isSubscriptionActive
              ? ROUTES.SUBSCRIPTION_BILLING
              : ROUTES.SUBSCRIPTION
          }
          className="font-archivo text-[12px] font-bold tracking-[0.04em] text-rust uppercase underline hover:text-primary-hover"
        >
          {isSubscriptionActive ? 'VIEW BILLING →' : 'ACTIVATE SUBSCRIPTION →'}
        </Link>
      </div>

      {/* ── Middle Section: Incoming Requests + Alerts ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Left: Incoming Requests (2/3 width) (PRD 1.11 & PRD 1.17) */}
        <div className="flex flex-col justify-between rounded-card border border-line bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-3.5 flex items-center justify-between">
            <h2 className="m-0 font-archivo text-[16px] font-bold text-ink">
              Incoming Requests
            </h2>
            <Link
              to={ROUTES.TRANSPORT_REQUESTS}
              className="font-archivo text-[12px] font-semibold text-rust no-underline hover:underline"
            >
              View all &rarr;
            </Link>
          </div>

          {incomingRequests.length === 0 ? (
            <div data-testid="empty-requests-state" className="py-4">
              <EmptyState
                title="No pending transport requests"
                description="When shippers dispatch loads matching your fleet, they will appear here for review."
                badgeText="0 Requests"
              />
            </div>
          ) : (
            <div className="overflow-x-auto rounded-btn border border-line/70">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-line bg-surface-subtle text-left">
                    <th className="px-3 py-2.5 font-mono text-[10.5px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                      Ref
                    </th>
                    <th className="px-3 py-2.5 font-mono text-[10.5px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                      Route
                    </th>
                    <th className="px-3 py-2.5 font-mono text-[10.5px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                      Load
                    </th>
                    <th className="px-3 py-2.5 font-mono text-[10.5px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                      Est.
                    </th>
                    <th className="px-3 py-2.5 text-right"></th>
                  </tr>
                </thead>
                <tbody>
                  {incomingRequests.slice(0, 5).map((r) => (
                    <tr
                      key={r.id}
                      className="border-b border-line/60 transition-colors last:border-b-0 hover:bg-surface-subtle/50"
                    >
                      <td className="px-3 py-3 font-mono text-[12px] font-bold text-ink">
                        <Link
                          to={`/transport-requests/${r.id}`}
                          className="text-rust no-underline hover:underline"
                        >
                          {r.displayRef || r.id.replace('TR-2026-', 'TR-')}
                        </Link>
                      </td>
                      <td className="px-3 py-3 font-archivo text-[13px] font-medium text-ink">
                        {r.routeSummary}
                      </td>
                      <td className="px-3 py-3 font-archivo text-[12.5px] font-medium text-ink-muted">
                        {r.cargo.weightTonnes} t · {r.cargo.volumeM3} m³
                      </td>
                      <td className="px-3 py-3 font-mono text-[13px] font-bold text-ink tabular-nums">
                        {r.formattedEstimate || 'Estimate unavailable'}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <span
                          className={`inline-flex items-center rounded-chip border px-2.5 py-0.5 font-mono text-[10.5px] font-semibold tracking-[0.05em] uppercase ${
                            r.status === 'NEW'
                              ? 'border-sage/30 bg-chip-success-bg text-chip-success-text'
                              : 'border-line bg-surface-subtle text-ink'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: Alerts Column (PRD 1.14 & PRD 1.15) */}
        <div className="flex flex-col gap-3.5">
          {/* Overdue Ack Alerts (PRD 1.15) */}
          {overdueAssignments.map((a) => (
            <div
              key={a.id}
              data-testid="alert-ack-overdue"
              className="rounded-card border border-red-interlock/30 bg-alert-red/60 p-4 shadow-sm"
            >
              <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-bold tracking-[0.08em] text-red-interlock uppercase">
                <span>▲</span> Ack Overdue
              </div>
              <div className="mt-1.5 mb-1 font-mono text-[13px] font-bold text-ink">
                {a.transportRequestRef
                  ? a.transportRequestRef.replace('TR-2026-', 'TR-')
                  : a.id}{' '}
                · {a.vehicleRegistration}
              </div>
              <div className="mb-3.5 font-archivo text-[12.5px] leading-[1.45] font-medium text-ink">
                Driver {a.driverName || 'assigned'} has not acknowledged within
                1 hour.
              </div>
              <Link
                to={`/assignments/${a.id}`}
                className="inline-flex h-9 items-center justify-center rounded-btn bg-rust px-4 font-archivo text-[12.5px] font-bold text-white no-underline shadow-sm transition-colors hover:bg-primary-hover"
              >
                Review &amp; Reassign
              </Link>
            </div>
          ))}

          {/* Document Verification Attention (PRD 1.14) */}
          {attentionDocs.length > 0 && (
            <div
              data-testid="alert-doc-attention"
              className="rounded-card border border-amber-delay/30 bg-alert-amber/70 p-4 shadow-sm"
            >
              <div className="font-mono text-[10.5px] font-bold tracking-[0.08em] text-[#854D0E] uppercase">
                Document Verification Attention
              </div>
              <div className="mt-1.5 mb-1 font-archivo text-[13.5px] font-bold text-ink">
                {attentionDocs.length} Document(s) Awaiting Review
              </div>
              <div className="mb-2 font-archivo text-[12px] leading-[1.4] font-medium text-ink-muted">
                Uploaded does not mean verified. Pending inspection:
              </div>
              <ul className="mb-3 list-disc space-y-1 pl-4 font-archivo text-[12px] text-ink">
                {attentionDocs.slice(0, 3).map((d) => (
                  <li key={d.id}>
                    <span className="font-semibold">{d.fileName}</span> (
                    {d.verificationStatus})
                  </li>
                ))}
              </ul>
              <Link
                to={ROUTES.VEHICLES}
                className="font-archivo text-[12px] font-bold text-rust underline hover:text-primary-hover"
              >
                Go to Compliance &rarr;
              </Link>
            </div>
          )}

          {/* Empty alerts state */}
          {totalAlertsCount === 0 && (
            <div
              data-testid="empty-alerts-state"
              className="rounded-card border border-line bg-white p-5 shadow-sm"
            >
              <div className="mb-1 font-mono text-[10.5px] font-bold tracking-[0.08em] text-sage uppercase">
                ✓ All Systems Normal
              </div>
              <div className="font-archivo text-[12.5px] font-medium text-ink-muted">
                No overdue acknowledgements and all vehicle documents are up to
                date.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fleet availability */}
      <div>
        <div className="rounded-card border border-line bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="m-0 font-archivo text-[15px] font-bold text-ink">
              Fleet Availability
            </h2>
            <Link
              to={ROUTES.VEHICLES}
              className="font-archivo text-[12px] font-semibold text-rust no-underline hover:underline"
            >
              View fleet &rarr;
            </Link>
          </div>

          {fleetAvailability.vehicles.length === 0 ? (
            <div data-testid="empty-fleet-state" className="py-2">
              <EmptyState
                title="No vehicles in workspace"
                description="Register vehicles and assign drivers to begin accepting transport requests."
                badgeText="0 Vehicles"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {fleetAvailability.vehicles.slice(0, 6).map((v) => {
                const isConflict = v.hasConflict;
                const isAvailable = v.effectiveStatus === 'AVAILABLE';
                return (
                  <div
                    key={v.id}
                    className="flex items-center justify-between rounded-btn border border-line/70 bg-surface-subtle/50 px-3.5 py-2.5"
                  >
                    <span className="font-mono text-[12.5px] font-bold text-ink">
                      {v.registrationNumber}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-archivo text-[12px] font-medium text-ink-muted">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${isAvailable ? 'bg-sage' : isConflict ? 'bg-amber-delay' : 'bg-gray-400'}`}
                        aria-hidden="true"
                      />
                      {isConflict ? 'Active on trip' : v.effectiveStatus}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
