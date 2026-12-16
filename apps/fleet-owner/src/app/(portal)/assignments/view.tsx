'use client';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from '@/lib/navigation';
import { EmptyState, StatusBadge } from '@/components';
import { PageLoader } from '@/components/common/PageLoader';
import { PrayaanPageBanner } from '@/components/common/PrayaanBrand';
import {
  resolveAssignmentStatus,
  type AssignmentCategory,
  type DriverAssignment,
} from '@/models';
import { assignmentService } from '@/services/assignment.service';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useAuth } from '@/context/AuthContext';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

interface Assignment {
  id: string;
  ref: string;
  vehicle: string;
  driver: string;
  route?: string;
  tripStatus?: string;
  milestone: string;
  lastUpdate: string;
  status: DriverAssignment['status'];
  category: AssignmentCategory;
}

type FilterKey = 'ALL' | 'AWAITING ACK' | 'ACTIVE' | 'EXCEPTIONS' | 'COMPLETED';

const PAGE_SIZE = 4;

export const AssignmentsPage: React.FC = () => {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const enabled = Boolean(userId && businessId);
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const rawFilter = params.get('status');
  const filter: FilterKey = [
    'ALL',
    'AWAITING ACK',
    'ACTIVE',
    'EXCEPTIONS',
    'COMPLETED',
  ].includes(rawFilter || '')
    ? (rawFilter as FilterKey)
    : 'ALL';
  const rawPage = params.get('page') || '1';
  const currentPage =
    /^\d+$/.test(rawPage) &&
    Number.isSafeInteger(Number(rawPage)) &&
    Number(rawPage) > 0
      ? Number(rawPage)
      : 1;
  const setQuery = (nextFilter: FilterKey, page: number) => {
    const next = new URLSearchParams(location.search);
    next.set('status', nextFilter);
    next.set('page', String(page));
    navigate(`${location.pathname}?${next}`, { replace: true });
  };

  const assignmentsQuery = useQuery({
    queryKey: ['fleet', 'assignments', userId, businessId],
    queryFn: () => assignmentService.listAssignments(),
    enabled,
    refetchOnMount: 'always',
  });
  const sourceAssignments = [...(assignmentsQuery.data ?? [])].sort(
    (a, b) =>
      (Date.parse(b.createdAt || b.assignedAt) || 0) -
        (Date.parse(a.createdAt || a.assignedAt) || 0) ||
      a.id.localeCompare(b.id),
  );
  const assignments: Assignment[] = sourceAssignments.map((a) => ({
    id: a.id,
    ref: a.publicRef || a.id,
    vehicle: a.vehicleRegistration,
    driver: a.driverName,
    route:
      a.routeOriginCity && a.routeDestinationCity
        ? `${a.routeOriginCity} → ${a.routeDestinationCity}`
        : undefined,
    tripStatus: a.tripStatus,
    milestone: a.milestoneDescription || 'Status unavailable',
    lastUpdate: a.lastUpdateDisplay || '—',
    status: a.status,
    category: a.category,
  }));
  const summary = {
    total: sourceAssignments.length,
    awaitingAck: sourceAssignments.filter((a) => a.category === 'AWAITING ACK')
      .length,
    active: sourceAssignments.filter((a) => a.category === 'ACTIVE').length,
    exceptions: sourceAssignments.filter((a) => a.category === 'EXCEPTIONS')
      .length,
    completed: sourceAssignments.filter((a) => a.category === 'COMPLETED')
      .length,
  };

  const filterTabs: { key: FilterKey; label: string; count: number }[] = [
    { key: 'ALL', label: 'ALL', count: summary.total || assignments.length },
    { key: 'AWAITING ACK', label: 'AWAITING ACK', count: summary.awaitingAck },
    { key: 'ACTIVE', label: 'ACTIVE', count: summary.active },
    { key: 'EXCEPTIONS', label: 'EXCEPTIONS', count: summary.exceptions },
    { key: 'COMPLETED', label: 'COMPLETED', count: summary.completed },
  ];

  const filteredAssignments = assignments.filter((item) => {
    if (filter === 'ALL') return true;
    return item.category === filter;
  });

  const totalItems = filteredAssignments.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const validCurrentPage = Math.min(currentPage, totalPages);

  const startIndex = (validCurrentPage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, totalItems);
  const displayedAssignments = filteredAssignments.slice(startIndex, endIndex);

  if (!enabled) {
    return <p role="alert">{vt('mee344e36e335')}</p>;
  }
  if (assignmentsQuery.isPending && assignmentsQuery.isFetching) {
    return <PageLoader message={vt('m34d51899c978')} />;
  }
  if (assignmentsQuery.isError && !assignmentsQuery.data) {
    return (
      <p role="alert">
        {vt('m2e745b246fd8')}{' '}
        <button type="button" onClick={() => void assignmentsQuery.refetch()}>
          {vt('m942087cc2d41')}
        </button>
      </p>
    );
  }

  const exceptionsList = sourceAssignments.filter(
    (a) => a.category === 'EXCEPTIONS',
  );

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* ── Page Header ── */}
      <PrayaanPageBanner
        eyebrow={vt('mc099f31c2dfe')}
        title={vt('mebf829a19857')}
        subtitle={vt('m838839ade2ab', {
          v0: summary.active,
          v1: summary.awaitingAck + summary.exceptions,
        })}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-3xl font-archivo text-sm leading-relaxed text-ink-muted">
          {vt('assignmentsLoadedBoundary')}
        </p>
        <button
          type="button"
          disabled={assignmentsQuery.isFetching}
          onClick={() => void assignmentsQuery.refetch()}
          className="inline-flex min-h-11 items-center rounded-btn border border-line bg-white px-4 font-archivo text-sm font-bold text-sage disabled:opacity-50"
        >
          {vt('assignmentsRefresh')}
        </button>
      </div>

      {assignmentsQuery.isError && (
        <p
          role="alert"
          className="rounded-btn border border-amber-delay/40 bg-alert-amber p-3 font-archivo text-xs text-[#854D0E]"
        >
          {vt('madc7028df600')}
        </p>
      )}

      {/* ── Filter Tabs ── */}
      <div className="flex flex-wrap items-center gap-2">
        {filterTabs.map((tab) => {
          const isActive = filter === tab.key;
          const tabTestId = `filter-tab-${tab.key.toLowerCase().replace(/\s+/g, '_')}`;
          return (
            <button
              key={tab.key}
              type="button"
              data-testid={tabTestId}
              aria-pressed={isActive}
              onClick={() => {
                setQuery(tab.key, 1);
              }}
              className={[
                'min-h-11 cursor-pointer rounded-chip border px-3.5 py-1 font-mono text-[11px] font-semibold tracking-[0.06em] uppercase transition-colors duration-150',
                isActive
                  ? 'border-rust bg-rust text-white shadow-sm'
                  : 'border-line bg-white text-ink hover:border-rust hover:text-rust',
              ].join(' ')}
            >
              {workflowText(tab.label)} · {tab.count}
            </button>
          );
        })}
      </div>

      {/* ── Table Card or Empty State ── */}
      {displayedAssignments.length === 0 ? (
        <EmptyState
          title={vt('m20a7d0ea327f')}
          description={vt('mbb242c4bcc83', { v0: filter })}
          badgeText={vt('mcc1d2f838445')}
          actionLabel={vt('mc4789056a24b')}
          onAction={() => {
            setQuery('ALL', 1);
          }}
        />
      ) : (
        <ul
          data-testid="assignments-table"
          className="grid list-none gap-3 p-0"
        >
          {displayedAssignments.map((row) => (
            <li key={row.id}>
              <article
                aria-labelledby={`assignment-${row.id}`}
                className="rounded-card border border-line bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h2
                      id={`assignment-${row.id}`}
                      className="font-archivo text-base font-bold text-ink"
                    >
                      {row.vehicle}
                    </h2>
                    <p className="font-archivo text-sm text-ink-muted">
                      {row.driver}
                    </p>
                    <Link
                      to={`/assignments/${row.id}`}
                      className="mt-1 inline-flex min-h-11 items-center font-mono text-xs font-bold break-all text-sage underline"
                    >
                      {row.ref}
                    </Link>
                  </div>
                  <StatusBadge
                    status={row.status}
                    resolver={resolveAssignmentStatus}
                  />
                </div>
                <p className="my-3 font-archivo text-sm font-semibold text-ink">
                  {row.route || vt('assignmentsRouteUnavailable')}
                </p>
                <div className="grid gap-3 border-y border-line py-3 font-archivo text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-ink-muted">
                      {vt('assignmentsProgress')}
                    </p>
                    <p>{workflowText(row.milestone)}</p>
                    {row.tripStatus && (
                      <p className="mt-1 text-xs text-ink-muted">
                        {vt('assignmentsTripStatus', {
                          v0: workflowText(row.tripStatus),
                        })}
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-ink-muted">
                      {vt('m44e1950b8200')}
                    </p>
                    <p>{row.lastUpdate}</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="max-w-xl font-archivo text-xs text-ink-muted">
                    {vt(
                      row.status === 'COMPLETED'
                        ? 'assignmentsCompletedHelp'
                        : ['REASSIGNED', 'CANCELLED'].includes(row.status)
                          ? 'assignmentsClosedHelp'
                          : 'assignmentsActiveHelp',
                    )}
                  </p>
                  <Link
                    to={`/assignments/${row.id}`}
                    className="inline-flex min-h-11 items-center rounded-btn bg-sage px-4 font-archivo text-sm font-bold text-white no-underline hover:opacity-90"
                  >
                    {vt(
                      row.status === 'COMPLETED'
                        ? 'assignmentsViewCompleted'
                        : ['REASSIGNED', 'CANCELLED'].includes(row.status)
                          ? 'assignmentsViewRecord'
                          : row.category === 'AWAITING ACK'
                            ? 'assignmentsCheckAck'
                            : row.category === 'EXCEPTIONS'
                              ? 'assignmentsReviewException'
                              : 'assignmentsOpenProgress',
                    )}
                  </Link>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}

      {/* ── Pagination ── */}
      {totalItems > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 py-2">
          <span className="font-archivo text-[13px] font-medium text-ink-muted">
            {vt('md604310a789a')} {startIndex + 1}–{endIndex}{' '}
            {vt('m28391d3bc64e')} {totalItems}
          </span>

          <div className="flex items-center gap-2">
            {/* PREV */}
            <button
              type="button"
              disabled={validCurrentPage === 1}
              onClick={() =>
                setQuery(filter, Math.max(1, validCurrentPage - 1))
              }
              className={[
                'min-h-11 rounded-btn border border-line bg-white px-3.5',
                'font-mono text-[12px] font-semibold text-ink uppercase',
                'transition-colors duration-100',
                validCurrentPage === 1
                  ? 'cursor-not-allowed opacity-50'
                  : 'cursor-pointer hover:bg-surface-subtle',
              ].join(' ')}
            >
              {vt('m525432ec085b')}
            </button>

            {/* Page Numbers */}
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter(
                (page) =>
                  page === 1 ||
                  page === totalPages ||
                  Math.abs(page - validCurrentPage) <= 1,
              )
              .map((pageNum) => {
                const isCurrent = pageNum === validCurrentPage;
                return (
                  <button
                    key={pageNum}
                    aria-current={isCurrent ? 'page' : undefined}
                    aria-label={vt('assignmentsPage', { v0: pageNum })}
                    type="button"
                    onClick={() => setQuery(filter, pageNum)}
                    className={[
                      'flex h-11 w-11 items-center justify-center rounded-btn border',
                      'cursor-pointer font-mono text-[13px] font-bold transition-colors duration-100',
                      isCurrent
                        ? 'border-rust bg-rust text-white'
                        : 'border-line bg-white text-ink hover:bg-surface-subtle',
                    ].join(' ')}
                  >
                    {pageNum}
                  </button>
                );
              })}

            {/* NEXT */}
            <button
              type="button"
              disabled={validCurrentPage === totalPages}
              onClick={() =>
                setQuery(filter, Math.min(totalPages, validCurrentPage + 1))
              }
              className={[
                'min-h-11 rounded-btn border border-line bg-white px-3.5',
                'font-mono text-[12px] font-semibold text-ink uppercase',
                'transition-colors duration-100',
                validCurrentPage === totalPages
                  ? 'cursor-not-allowed opacity-50'
                  : 'cursor-pointer hover:bg-surface-subtle',
              ].join(' ')}
            >
              {vt('mbcf0489a7b45')}
            </button>
          </div>
        </div>
      )}

      {/* ── Bottom Section: Active Exceptions Alert (Data-Driven) ── */}
      {exceptionsList.length > 0 && (
        <div className="rounded-card border border-red-interlock/30 bg-alert-red/60 px-6 py-5 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-1 font-mono text-[11px] font-bold tracking-[0.08em] text-red-interlock uppercase">
                {vt('mba5953443234')}
                {exceptionsList.length})
              </div>
              <div className="font-archivo text-[16px] font-bold text-ink">
                {exceptionsList[0].publicRef || exceptionsList[0].id}:{' '}
                {exceptionsList[0].milestoneDescription || vt('mc9446449c0ae')}
              </div>
              <div className="mt-0.5 font-archivo text-[13px] font-medium text-ink-muted">
                {exceptionsList[0].vehicleRegistration} ·{' '}
                {exceptionsList[0].driverName}
              </div>
            </div>
            <Link
              to={`/assignments/${exceptionsList[0].id}`}
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-btn bg-rust px-5 font-archivo text-[13px] font-bold text-white no-underline shadow-sm transition-colors hover:bg-primary-hover"
            >
              {vt('m18a167df3d20')}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default AssignmentsPage;
