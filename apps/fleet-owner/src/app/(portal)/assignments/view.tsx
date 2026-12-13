import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@/lib/navigation';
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

interface Assignment {
  id: string;
  ref: string;
  vehicleDriver: string;
  milestone: string;
  lastUpdate: string;
  status: DriverAssignment['status'];
  category: AssignmentCategory;
}

type FilterKey = 'ALL' | 'AWAITING ACK' | 'ACTIVE' | 'EXCEPTIONS' | 'COMPLETED';

const PAGE_SIZE = 4;

export const AssignmentsPage: React.FC = () => {
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const enabled = Boolean(userId && businessId);
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const assignmentsQuery = useQuery({
    queryKey: ['fleet', 'assignments', userId, businessId],
    queryFn: () => assignmentService.listAssignments(),
    enabled,
    refetchOnMount: 'always',
  });
  const sourceAssignments = assignmentsQuery.data ?? [];
  const assignments: Assignment[] = sourceAssignments.map((a) => ({
    id: a.id,
    ref: a.publicRef || a.id,
    vehicleDriver: `${a.vehicleRegistration} · ${a.driverName}`,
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
    return (
      <p role="alert">
        Select a fleet business and sign in to load assignments.
      </p>
    );
  }
  if (assignmentsQuery.isPending && assignmentsQuery.isFetching) {
    return <PageLoader message="Loading assignments and trips..." />;
  }
  if (assignmentsQuery.isError && !assignmentsQuery.data) {
    return (
      <p role="alert">
        Assignments could not be loaded.{' '}
        <button type="button" onClick={() => void assignmentsQuery.refetch()}>
          Retry
        </button>
      </p>
    );
  }

  const exceptionsList = sourceAssignments.filter(
    (a) => a.category === 'EXCEPTIONS',
  );

  return (
    <div className="space-y-5">
      {/* ── Page Header ── */}
      <PrayaanPageBanner
        eyebrow="Live Trip Dispatch"
        title="Assignments / Trips"
        subtitle={`${summary.active} active · ${summary.awaitingAck + summary.exceptions} need attention`}
      />

      {assignmentsQuery.isError && (
        <p
          role="alert"
          className="rounded-btn border border-amber-delay/40 bg-alert-amber p-3 font-archivo text-xs text-[#854D0E]"
        >
          Assignment refresh failed. Showing the last confirmed list.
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
              onClick={() => {
                setFilter(tab.key);
                setCurrentPage(1);
              }}
              className={[
                'h-8 cursor-pointer rounded-chip border px-3.5 py-1 font-mono text-[11px] font-semibold tracking-[0.06em] uppercase transition-colors duration-150',
                isActive
                  ? 'border-rust bg-rust text-white shadow-sm'
                  : 'border-line bg-white text-ink hover:border-rust hover:text-rust',
              ].join(' ')}
            >
              {tab.label} · {tab.count}
            </button>
          );
        })}
      </div>

      {/* ── Table Card or Empty State ── */}
      {displayedAssignments.length === 0 ? (
        <EmptyState
          title="No assignments found"
          description={`There are no assignments matching the "${filter}" filter.`}
          badgeText="EMPTY"
          actionLabel="Show All Assignments"
          onAction={() => {
            setFilter('ALL');
            setCurrentPage(1);
          }}
        />
      ) : (
        <div className="overflow-hidden rounded-card border border-line bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table
              data-testid="assignments-table"
              className="w-full border-collapse"
            >
              <thead>
                <tr className="border-b border-line bg-surface-subtle text-left">
                  <th className="w-[14%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Ref
                  </th>
                  <th className="w-[32%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Vehicle / Driver
                  </th>
                  <th className="w-[26%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Milestone
                  </th>
                  <th className="w-[14%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Last Update
                  </th>
                  <th className="w-[14%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {displayedAssignments.map((row, index) => {
                  const isLast = index === displayedAssignments.length - 1;
                  return (
                    <tr
                      key={row.id}
                      className={`h-[56px] transition-colors hover:bg-surface-subtle/50 ${isLast ? '' : 'border-b border-line/60'}`}
                    >
                      <td className="px-4 py-3.5 font-mono text-[13px] font-bold text-ink">
                        <Link
                          to={`/assignments/${row.id}`}
                          className="font-bold text-rust no-underline hover:underline"
                        >
                          {row.ref}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 font-archivo text-[13.5px] font-medium text-ink">
                        {row.vehicleDriver}
                      </td>
                      <td className="px-4 py-3.5 font-archivo text-[13px] font-medium text-ink-muted">
                        {row.milestone}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[12.5px] font-semibold text-ink">
                        {row.lastUpdate}
                      </td>
                      {/* STATUS BADGE (centralized resolver) */}
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          status={row.status}
                          resolver={resolveAssignmentStatus}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Pagination ── */}
      {totalItems > 0 && (
        <div className="flex items-center justify-between py-2">
          <span className="font-archivo text-[13px] font-medium text-ink-muted">
            Showing {startIndex + 1}–{endIndex} of {totalItems}
          </span>

          <div className="flex items-center gap-2">
            {/* PREV */}
            <button
              type="button"
              disabled={validCurrentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className={[
                'h-9 rounded-btn border border-line bg-white px-3.5',
                'font-mono text-[12px] font-semibold text-ink uppercase',
                'transition-colors duration-100',
                validCurrentPage === 1
                  ? 'cursor-not-allowed opacity-50'
                  : 'cursor-pointer hover:bg-surface-subtle',
              ].join(' ')}
            >
              ← Prev
            </button>

            {/* Page Numbers */}
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(
              (pageNum) => {
                const isCurrent = pageNum === validCurrentPage;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    className={[
                      'flex h-9 w-9 items-center justify-center rounded-btn border',
                      'cursor-pointer font-mono text-[13px] font-bold transition-colors duration-100',
                      isCurrent
                        ? 'border-rust bg-rust text-white'
                        : 'border-line bg-white text-ink hover:bg-surface-subtle',
                    ].join(' ')}
                  >
                    {pageNum}
                  </button>
                );
              },
            )}

            {/* NEXT */}
            <button
              type="button"
              disabled={validCurrentPage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className={[
                'h-9 rounded-btn border border-line bg-white px-3.5',
                'font-mono text-[12px] font-semibold text-ink uppercase',
                'transition-colors duration-100',
                validCurrentPage === totalPages
                  ? 'cursor-not-allowed opacity-50'
                  : 'cursor-pointer hover:bg-surface-subtle',
              ].join(' ')}
            >
              Next →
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
                Active Exceptions ({exceptionsList.length})
              </div>
              <div className="font-archivo text-[16px] font-bold text-ink">
                {exceptionsList[0].publicRef || exceptionsList[0].id}:{' '}
                {exceptionsList[0].milestoneDescription ||
                  'Driver attention required'}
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
              Review Trip
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default AssignmentsPage;
