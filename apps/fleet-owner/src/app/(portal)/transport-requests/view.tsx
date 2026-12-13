import { PoolInvitations } from '@/components/pooling/PoolInvitations';
import { ActivePooling } from '@/components/pooling/ActivePooling';
import React, { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { EmptyState, StatusBadge } from '@/components';
import { PageLoader } from '@/components/common/PageLoader';
import { PrayaanPageBanner } from '@/components/common/PrayaanBrand';
import { RefreshCw, Search } from 'lucide-react';
import {
  resolveRequestStatus,
  TransportRequestStatus,
  TransportRequest,
} from '@/models';
import { transportRequestService } from '@/services/transportRequest.service';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useAuth } from '@/context/AuthContext';

interface TableRequestItem {
  id: string;
  ref: string;
  orderRef?: string;
  orderId?: string;
  route: string;
  pickup: string;
  deliveryDate?: string;
  cargoReady?: boolean;
  load: string;
  estimate: string;
  status: TransportRequestStatus;
  commodityName?: string;
}

type FilterKey = 'ALL' | 'NEW' | 'REVIEWING' | 'ACCEPTED' | 'REJECTED';

const PAGE_SIZE = 6;

export const TransportRequestsPage: React.FC = () => {
  const { session } = useAuth();
  const [searchParams] = useSearchParams();
  const poolRequestId = searchParams.get('poolRequestId') || '';
  const poolTripId = searchParams.get('poolTripId') || '';
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const enabled = Boolean(userId && businessId);
  const requestsQuery = useQuery({
    queryKey: ['fleet', 'transport-requests', userId, businessId],
    queryFn: () => transportRequestService.listRequests(),
    enabled,
    refetchOnMount: 'always',
  });
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const sourceRequests = requestsQuery.data ?? [];
  const isLoading = requestsQuery.isPending && requestsQuery.isFetching;
  const loadError = requestsQuery.isError
    ? requestsQuery.error instanceof Error
      ? requestsQuery.error.message
      : 'Failed to load transport requests.'
    : null;
  const summary = {
    total: sourceRequests.length,
    newCount: sourceRequests.filter((r) => r.status === 'NEW').length,
    reviewingCount: sourceRequests.filter((r) => r.status === 'REVIEWING')
      .length,
    acceptedCount: sourceRequests.filter((r) => r.status === 'ACCEPTED').length,
    rejectedCount: sourceRequests.filter((r) => r.status === 'REJECTED').length,
  };

  const [modalAccept, setModalAccept] = useState<boolean>(false);
  const [modalReject, setModalReject] = useState<boolean>(false);
  const [modalSubscription, setModalSubscription] = useState<boolean>(false);
  const [selectedRequest, setSelectedRequest] =
    useState<TableRequestItem | null>(null);

  const hasModals = modalAccept || modalReject || modalSubscription;

  const requests: TableRequestItem[] = sourceRequests.map(
    (r: TransportRequest) => {
      const pickupDate = r.origin?.windowStart
        ? new Date(r.origin.windowStart).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          })
        : 'Not provided';

      const deliveryDate = r.destination?.windowEnd
        ? new Date(r.destination.windowEnd).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          })
        : undefined;

      const isReady = r.consignmentStatus?.toUpperCase() === 'READY';

      const rawWeight = r.cargo?.weightTonnes ?? 0;
      const rawVol = r.cargo?.volumeM3 ?? 0;
      let loadText = 'Weight not provided';
      if (rawWeight > 0) {
        loadText =
          rawVol > 0 ? `${rawWeight} t · ${rawVol} m³` : `${rawWeight} t`;
      }

      return {
        id: r.id,
        ref: r.displayRef || r.publicRef || r.id,
        orderRef: r.orderRef,
        orderId: r.orderId,
        route:
          r.routeSummary ||
          `${r.origin?.locationName || 'Origin'} → ${r.destination?.locationName || 'Destination'}`,
        pickup: pickupDate,
        deliveryDate,
        cargoReady: r.consignmentStatus ? isReady : undefined,
        load: loadText,
        estimate:
          r.formattedEstimate ||
          (r.freightEstimate
            ? `₹${(r.freightEstimate.totalAmountMinor / 100).toLocaleString('en-IN')}`
            : 'Not available'),
        status: r.status,
        commodityName: r.cargo?.commodityName,
      };
    },
  );

  // Support URL triggers for dialogs (e.g. ?modal=accept | ?modal=reject | ?modal=subscription)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const modalParam = params.get('modal');
    if (modalParam === 'accept' || params.get('accept') === 'true') {
      setModalAccept(true);
    } else if (modalParam === 'reject' || params.get('reject') === 'true') {
      setModalReject(true);
    } else if (
      modalParam === 'subscription' ||
      params.get('subscription') === 'true'
    ) {
      setModalSubscription(true);
    }
  }, []);

  const handleFilterChange = (newFilter: FilterKey) => {
    setFilter(newFilter);
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    setFilter('ALL');
    setSearchQuery('');
    setCurrentPage(1);
  };

  // Search & Filter combined on local records (PRD 2.3)
  const filteredRequests = useMemo(() => {
    return requests.filter((req: TableRequestItem) => {
      // 1. Status filter
      if (filter !== 'ALL' && req.status !== filter) {
        return false;
      }

      // 2. Search query filter (searches ref, route, commodity, pickup)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesRef = req.ref.toLowerCase().includes(q);
        const matchesRoute = req.route.toLowerCase().includes(q);
        const matchesCommodity =
          req.commodityName?.toLowerCase().includes(q) || false;
        const matchesLoad = req.load.toLowerCase().includes(q);
        if (!matchesRef && !matchesRoute && !matchesCommodity && !matchesLoad) {
          return false;
        }
      }

      return true;
    });
  }, [requests, filter, searchQuery]);

  const filterTabs: { key: FilterKey; label: string; count: number }[] = [
    { key: 'ALL', label: 'ALL', count: summary.total || requests.length },
    { key: 'NEW', label: 'NEW', count: summary.newCount },
    { key: 'REVIEWING', label: 'REVIEWING', count: summary.reviewingCount },
    { key: 'ACCEPTED', label: 'ACCEPTED', count: summary.acceptedCount },
    { key: 'REJECTED', label: 'REJECTED', count: summary.rejectedCount },
  ];

  const totalItems = filteredRequests.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const validCurrentPage = Math.min(currentPage, totalPages);

  const startIndex = (validCurrentPage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, totalItems);
  const currentRequests = filteredRequests.slice(startIndex, endIndex);

  const isFiltered = filter !== 'ALL' || searchQuery.trim().length > 0;

  return (
    <div data-testid="transport-requests-page" className="space-y-5">
      <PoolInvitations businessId={businessId || ''} userId={userId} />
      <ActivePooling
        businessId={businessId || ''}
        userId={userId}
        initialRequestId={poolRequestId}
        initialTripId={poolTripId}
      />
      {/* ── Page Header ── */}
      <PrayaanPageBanner
        eyebrow="Freight Dispatch Queue"
        title="Transport Requests"
        subtitle={`${requestsQuery.data ? summary.newCount : '—'} awaiting your decision · newest first`}
        action={
          <button
            type="button"
            onClick={() => void requestsQuery.refetch()}
            disabled={requestsQuery.isFetching}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-btn bg-white px-4 font-archivo text-[13px] font-bold text-[#165B33] shadow-sm transition-colors hover:bg-[#F0F6F2] disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              className={requestsQuery.isFetching ? 'animate-spin' : ''}
            />
            <span>
              {requestsQuery.isFetching ? 'Syncing...' : '↻ Refresh Requests'}
            </span>
          </button>
        }
      />

      {loadError && (
        <div className="flex items-center justify-between rounded-btn border border-red-interlock/40 bg-alert-red p-3.5 font-archivo text-xs text-chip-error-text">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void requestsQuery.refetch()}
            className="ml-3 cursor-pointer font-bold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* ── Search Bar & Filter Controls (PRD 2.3) ── */}
      <div className="flex flex-col justify-between gap-3 rounded-card border border-line bg-white p-3.5 shadow-sm sm:flex-row sm:items-center">
        {/* Search Input */}
        <div className="relative max-w-md flex-1">
          <Search
            size={15}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="text"
            data-testid="request-search-input"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by route, city, ref, or commodity..."
            className="focus:ring-brand-ring/20 h-10 w-full rounded-btn border border-line bg-white pr-8 pl-9 font-archivo text-[13px] text-ink outline-none placeholder:font-normal placeholder:text-ink-muted focus:border-rust focus:ring-2"
          />
          {searchQuery && (
            <button
              type="button"
              data-testid="clear-search-btn"
              onClick={() => setSearchQuery('')}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer border-0 bg-transparent p-0 text-sm text-ink-muted hover:text-ink"
            >
              ✕
            </button>
          )}
        </div>

        {/* Clear Filters Action */}
        {isFiltered && (
          <button
            type="button"
            data-testid="clear-filters-btn"
            onClick={handleClearFilters}
            className="cursor-pointer self-start border-0 bg-transparent p-0 font-archivo text-[12px] font-bold text-rust hover:underline sm:self-center"
          >
            Clear Filters ({totalItems} matching)
          </button>
        )}
      </div>

      {/* ── Filter Tabs (PRD 2.3) ── */}
      <div className="flex flex-wrap items-center gap-2">
        {filterTabs.map((tab) => {
          const isActive = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              data-testid={`filter-tab-${tab.key.toLowerCase()}`}
              onClick={() => handleFilterChange(tab.key)}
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

      {/* ── Requests Table Container or Empty State (PRD 2.1 & PRD 2.3) ── */}
      {isLoading ? (
        <div
          data-testid="requests-loading"
          className="p-8 text-center font-archivo"
        >
          <PageLoader message="Loading transport requests..." />
        </div>
      ) : !enabled ? (
        <p role="alert">
          Select a fleet business and sign in to load transport requests.
        </p>
      ) : requestsQuery.isPending ? (
        <p role="alert">
          Transport requests are unavailable while offline. Reconnect and retry.
        </p>
      ) : requestsQuery.isError &&
        !requestsQuery.data ? null : filteredRequests.length === 0 ? (
        <EmptyState
          title={isFiltered ? 'No matching requests' : 'No requests yet'}
          description={
            isFiltered
              ? `No transport requests match your active filters (status: ${filter}${
                  searchQuery ? `, search: "${searchQuery}"` : ''
                }).`
              : 'New transport requests dispatched by shippers will appear here.'
          }
          badgeText={isFiltered ? '0 RESULTS' : 'EMPTY'}
          actionLabel={isFiltered ? 'Clear Filters & Show All' : undefined}
          onAction={isFiltered ? handleClearFilters : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-card border border-line bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table
              data-testid="transport-requests-table"
              className="w-full min-w-[600px] border-collapse"
            >
              <thead>
                <tr className="border-b border-line bg-surface-subtle text-left">
                  <th className="w-[12%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Ref
                  </th>
                  <th className="w-[26%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Route
                  </th>
                  <th className="w-[17%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Schedule
                  </th>
                  <th className="w-[17%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Load
                  </th>
                  <th className="w-[14%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Estimate
                  </th>
                  <th className="w-[14%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {currentRequests.map((req: TableRequestItem, index: number) => {
                  const isLast = index === currentRequests.length - 1;
                  return (
                    <tr
                      key={req.id}
                      data-testid={`request-row-${req.id}`}
                      className={`h-[56px] transition-colors hover:bg-surface-subtle/50 ${isLast ? '' : 'border-b border-line/60'}`}
                    >
                      {/* REF */}
                      <td className="px-4 py-3.5 font-mono text-[13px] font-bold text-ink">
                        <Link
                          to={`/transport-requests/${req.id}`}
                          className="block max-w-[170px] truncate text-rust no-underline hover:underline"
                          title={req.ref}
                        >
                          {req.ref}
                        </Link>
                        {(req.orderRef || req.orderId) && (
                          <span
                            className="mt-0.5 block max-w-[170px] truncate font-mono text-[11px] font-normal text-ink-muted"
                            title={req.orderRef || req.orderId}
                          >
                            Ord:{' '}
                            {req.orderRef ||
                              (req.orderId
                                ? `${req.orderId.slice(0, 8)}...`
                                : '')}
                          </span>
                        )}
                      </td>

                      {/* ROUTE */}
                      <td className="px-3 py-3.5 font-archivo text-[14px] font-medium text-ink">
                        {req.route}
                      </td>

                      {/* SCHEDULE */}
                      <td className="px-3 py-3.5 font-archivo text-[13px] font-medium text-ink">
                        <div>
                          <span>{req.pickup}</span>
                          {req.deliveryDate && (
                            <span className="block font-mono text-[11px] text-ink-muted">
                              Del: {req.deliveryDate}
                            </span>
                          )}
                        </div>
                        {req.cargoReady !== undefined && (
                          <span
                            className={`mt-1 inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                              req.cargoReady
                                ? 'border-[#15803D]/30 bg-[#E3F2E7] font-bold text-[#15803D]'
                                : 'border-[#92400E]/30 bg-[#FEF3C7] text-[#92400E]'
                            }`}
                          >
                            {req.cargoReady
                              ? '✓ Staged at Bay'
                              : '⏳ Packaging Pending'}
                          </span>
                        )}
                      </td>

                      {/* LOAD */}
                      <td className="px-3 py-3.5 font-archivo text-[13px] font-medium text-ink">
                        {req.load}
                      </td>

                      {/* ESTIMATE */}
                      <td className="px-3 py-3.5 font-mono text-[14px] font-bold text-ink">
                        {req.estimate}
                      </td>

                      {/* STATUS BADGE */}
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRequest(req);
                            if (
                              req.status === 'NEW' ||
                              req.status === 'REVIEWING'
                            ) {
                              setModalAccept(true);
                            } else if (req.status === 'REJECTED') {
                              setModalReject(true);
                            }
                          }}
                          className="cursor-pointer border-0 bg-transparent p-0 text-left"
                          title="Click to view details or action"
                        >
                          <StatusBadge
                            status={req.status}
                            resolver={resolveRequestStatus}
                          />
                        </button>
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
        <div className="flex flex-wrap items-center justify-between gap-3 py-2">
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

      {/* ── Summary Statistics Cards ── */}
      {requestsQuery.data && (
        <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-3">
          {/* Total Active Decisions */}
          <div className="rounded-card border border-line bg-white px-6 py-5 shadow-sm">
            <div className="mb-2 font-mono text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
              Pending Decision
            </div>
            <div className="mb-1.5 font-archivo text-[32px] leading-[1.1] font-extrabold text-rust tabular-nums">
              {summary.newCount + summary.reviewingCount}
            </div>
            <div className="font-archivo text-[13px] font-medium text-ink-muted">
              {summary.newCount} new · {summary.reviewingCount} reviewing
            </div>
          </div>

          {/* Accepted Count */}
          <div className="rounded-card border border-line bg-white px-6 py-5 shadow-sm">
            <div className="mb-2 font-mono text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
              Accepted Requests
            </div>
            <div className="mb-1.5 font-archivo text-[32px] leading-[1.1] font-extrabold text-ink tabular-nums">
              {summary.acceptedCount}
            </div>
            <div className="font-archivo text-[13px] font-medium text-ink-muted">
              scheduled for vehicle assignment
            </div>
          </div>

          {/* Rejected Count */}
          <div className="rounded-card border border-line bg-white px-6 py-5 shadow-sm">
            <div className="mb-2 font-mono text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
              Declined Requests
            </div>
            <div className="mb-1.5 font-archivo text-[32px] leading-[1.1] font-extrabold text-ink tabular-nums">
              {summary.rejectedCount}
            </div>
            <div className="font-archivo text-[13px] font-medium text-ink-muted">
              logged with refusal justifications
            </div>
          </div>
        </div>
      )}

      {/* ── 3 Modals Showcase Overlay ── */}
      {hasModals && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-x-auto bg-ink/50 p-6 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setModalAccept(false);
              setModalReject(false);
              setModalSubscription(false);
            }
          }}
        >
          <div className="my-auto flex min-w-max items-stretch justify-center gap-6">
            {/* Modal 1: Accept Request */}
            {modalAccept && (
              <div className="relative flex w-[360px] shrink-0 flex-col justify-between rounded-card border border-line bg-white p-6 shadow-xl">
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="font-archivo text-[18px] font-bold text-ink">
                      Accept Request?
                    </h3>
                    <button
                      type="button"
                      onClick={() => setModalAccept(false)}
                      className="cursor-pointer p-1 text-[14px] leading-none font-bold text-ink-muted hover:text-ink"
                      aria-label="Close"
                    >
                      ✕
                    </button>
                  </div>
                  <p className="mb-4 font-archivo text-[12.5px] font-medium text-ink-muted">
                    {selectedRequest
                      ? `${selectedRequest.ref} · ${selectedRequest.route}`
                      : 'Review cargo details before selecting a vehicle.'}
                  </p>

                  {selectedRequest && (
                    <div className="mb-4 rounded-btn bg-surface-subtle p-3">
                      <div className="flex items-center justify-between border-b border-line/60 pb-2">
                        <span className="font-archivo text-[12.5px] font-medium text-ink-muted">
                          Load
                        </span>
                        <span className="font-mono text-[13px] font-bold text-ink">
                          {selectedRequest.load}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-2">
                        <span className="font-archivo text-[12.5px] font-medium text-ink-muted">
                          Estimate
                        </span>
                        <span className="font-mono text-[13px] font-bold text-ink">
                          {selectedRequest.estimate}
                        </span>
                      </div>
                    </div>
                  )}

                  <p className="mb-6 font-archivo text-[12.5px] font-medium text-ink-muted">
                    You will choose a vehicle and driver next.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setModalAccept(false)}
                    className="h-10 cursor-pointer rounded-btn border border-line bg-white px-4 font-archivo text-[12.5px] font-semibold text-ink hover:bg-surface-subtle"
                  >
                    Cancel
                  </button>
                  <Link
                    to={
                      selectedRequest
                        ? `/transport-requests/${selectedRequest.id}/select-vehicle`
                        : ROUTES.TRANSPORT_REQUESTS
                    }
                    onClick={() => setModalAccept(false)}
                    className="flex h-10 cursor-pointer items-center justify-center rounded-btn bg-rust px-4 font-archivo text-[12.5px] font-bold text-white no-underline transition-colors hover:bg-primary-hover"
                  >
                    Accept Request
                  </Link>
                </div>
              </div>
            )}

            {/* Modal 2: Reject Request */}
            {modalReject && (
              <div className="relative flex w-[360px] shrink-0 flex-col justify-between rounded-card border border-line bg-white p-6 shadow-xl">
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="font-archivo text-[18px] font-bold text-ink">
                      Reject Request?
                    </h3>
                    <button
                      type="button"
                      onClick={() => setModalReject(false)}
                      className="cursor-pointer p-1 text-[14px] leading-none font-bold text-ink-muted hover:text-ink"
                      aria-label="Close"
                    >
                      ✕
                    </button>
                  </div>
                  <p className="mb-4 font-archivo text-[12.5px] font-medium text-ink-muted">
                    {selectedRequest
                      ? `${selectedRequest.ref} will be declined.`
                      : 'This transport request will be declined.'}
                  </p>

                  <div className="mb-6">
                    <label className="mb-1.5 block font-mono text-[10.5px] font-semibold tracking-[0.06em] text-ink-muted uppercase">
                      Reason (Optional)
                    </label>
                    <textarea
                      placeholder="Enter reason for declining..."
                      rows={3}
                      className="box-border w-full resize-none rounded-btn border border-line bg-white p-3 font-archivo text-[13px] font-medium text-ink focus:border-rust focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setModalReject(false)}
                    className="h-10 cursor-pointer rounded-btn border border-line bg-white px-4 font-archivo text-[12.5px] font-semibold text-ink hover:bg-surface-subtle"
                  >
                    Keep Request
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalReject(false)}
                    className="h-10 cursor-pointer rounded-btn bg-red-interlock px-4 font-archivo text-[12.5px] font-bold text-white hover:bg-[#991B1B]"
                  >
                    Reject Request
                  </button>
                </div>
              </div>
            )}

            {/* Modal 3: Subscription Active */}
            {modalSubscription && (
              <div className="relative flex w-[360px] shrink-0 flex-col justify-between rounded-card border border-line bg-white p-6 shadow-xl">
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="font-archivo text-[18px] font-bold text-ink">
                      Subscription Active
                    </h3>
                    <button
                      type="button"
                      onClick={() => setModalSubscription(false)}
                      className="cursor-pointer p-1 text-[14px] leading-none font-bold text-ink-muted hover:text-ink"
                      aria-label="Close"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="my-5 flex items-center justify-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full border border-sage/30 bg-chip-success-bg text-sage">
                      <svg
                        width="28"
                        height="28"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                  </div>

                  <p className="mx-auto mb-6 max-w-[260px] text-center font-archivo text-[13px] leading-relaxed font-medium text-ink-muted">
                    Your demo plan is active. Check Billing for its current
                    validity date.
                  </p>
                </div>

                <Link
                  to={ROUTES.DASHBOARD}
                  onClick={() => setModalSubscription(false)}
                  className="flex h-11 w-full cursor-pointer items-center justify-center rounded-btn bg-rust font-archivo text-[13px] font-bold text-white no-underline transition-colors hover:bg-primary-hover"
                >
                  Go to Dashboard
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default TransportRequestsPage;
