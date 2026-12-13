import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { vehicleService, subscriptionService } from '@/services';
import { type Vehicle, VehicleAvailabilityStatus } from '@/models';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useAuth } from '@/context/AuthContext';
import { StatusBadge } from '@/components';
import {
  resolveVehicleAvailability,
  resolveVehicleVerification,
} from '@/models/statuses';
import { EmptyState } from '@/components/common/states';
import { PageLoader } from '@/components/common/PageLoader';
import { PrayaanPageBanner } from '@/components/common/PrayaanBrand';
import { Plus, Search } from 'lucide-react';

type FilterKey = 'ALL' | VehicleAvailabilityStatus;

const PAGE_SIZE = 6;
const EMPTY_VEHICLES: Vehicle[] = [];

export const VehiclesPage: React.FC = () => {
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const enabled = Boolean(userId && businessId);
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const vehiclesQuery = useQuery({
    queryKey: ['fleet', 'vehicles', userId, businessId],
    queryFn: () => vehicleService.listVehicles(),
    enabled,
    refetchOnMount: 'always',
  });
  const subscriptionQuery = useQuery({
    queryKey: ['fleet', 'vehicle-subscription', userId, businessId],
    queryFn: () => subscriptionService.getCurrentSubscription(),
    enabled,
    refetchOnMount: 'always',
  });
  const vehicles = vehiclesQuery.data ?? EMPTY_VEHICLES;
  const isSubscribed = subscriptionQuery.data?.status === 'ACTIVE';
  const summary = useMemo(
    () => ({
      total: vehicles.length,
      available: vehicles.filter((v) => v.status === 'AVAILABLE').length,
      onAssignment: vehicles.filter((v) => v.status === 'ON_ASSIGNMENT').length,
      unavailable: vehicles.filter(
        (v) => v.status === 'UNAVAILABLE' || v.status === 'MAINTENANCE',
      ).length,
      verifiedCount: vehicles.filter((v) => v.verificationStatus === 'VERIFIED')
        .length,
    }),
    [vehicles],
  );

  // Filtered and searched vehicles
  const filteredVehicles = useMemo(() => {
    return vehicles.filter((v) => {
      if (filter !== 'ALL' && v.status !== filter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const reg = v.registrationNumber.toLowerCase();
        const cat = v.categoryName?.toLowerCase() || '';
        const body = v.bodyType?.toLowerCase() || '';
        const driver = v.associatedDriverName?.toLowerCase() || '';
        const make = v.makeModel?.toLowerCase() || '';
        if (
          !reg.includes(q) &&
          !cat.includes(q) &&
          !body.includes(q) &&
          !driver.includes(q) &&
          !make.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [vehicles, filter, searchQuery]);

  const totalPages = Math.ceil(filteredVehicles.length / PAGE_SIZE) || 1;
  const paginatedVehicles = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredVehicles.slice(start, start + PAGE_SIZE);
  }, [filteredVehicles, currentPage]);

  const handleClearFilters = () => {
    setFilter('ALL');
    setSearchQuery('');
    setCurrentPage(1);
  };

  const isFiltered = filter !== 'ALL' || searchQuery.trim().length > 0;

  if (!enabled) {
    return (
      <p role="alert">Select a fleet business and sign in to load vehicles.</p>
    );
  }
  if (vehiclesQuery.isPending && vehiclesQuery.isFetching) {
    return (
      <div data-testid="vehicles-loading">
        <PageLoader message="Loading vehicles..." />
      </div>
    );
  }
  if (vehiclesQuery.isError && !vehiclesQuery.data) {
    return (
      <div role="alert">
        Vehicles could not be loaded.{' '}
        <button type="button" onClick={() => void vehiclesQuery.refetch()}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div data-testid="vehicles-page" className="space-y-5">
      {/* ── Top Header Row ── */}
      <PrayaanPageBanner
        eyebrow="Fleet Registry"
        title="Fleet Vehicles"
        subtitle={`${summary.total} total · ${summary.available} available for booking`}
        action={
          subscriptionQuery.data ? (
            <Link
              to={isSubscribed ? ROUTES.VEHICLE_ADD : ROUTES.SUBSCRIPTION}
              data-testid="add-vehicle-btn"
              className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-btn bg-white px-4 font-archivo text-[13px] font-bold text-[#165B33] no-underline shadow-sm transition-colors hover:bg-[#F0F6F2]"
            >
              <Plus size={15} />
              <span>Add Vehicle</span>
            </Link>
          ) : undefined
        }
      />

      {/* ── Subscription Paywall Warning Banner ── */}
      {vehiclesQuery.isError && (
        <p
          role="alert"
          className="rounded-btn border border-amber-delay/40 bg-alert-amber p-3 font-archivo text-xs text-[#854D0E]"
        >
          Vehicle refresh failed. Showing the last confirmed list.
        </p>
      )}
      {subscriptionQuery.isError && (
        <p
          role="alert"
          className="rounded-btn border border-red-interlock/40 bg-alert-red p-3 font-archivo text-xs text-chip-error-text"
        >
          Subscription status could not be loaded.{' '}
          <button
            type="button"
            onClick={() => void subscriptionQuery.refetch()}
            className="cursor-pointer font-bold underline"
          >
            Retry
          </button>
        </p>
      )}
      {subscriptionQuery.data && !isSubscribed && (
        <div
          data-testid="subscription-warning-banner"
          className="flex flex-col items-start justify-between gap-3 rounded-card border border-amber-delay/40 bg-alert-amber p-4 shadow-sm sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-2.5">
            <span className="rounded-chip bg-amber-delay px-2.5 py-0.5 font-mono text-[11px] font-bold text-white uppercase">
              Subscription Inactive
            </span>
            <span className="font-archivo text-xs font-semibold text-[#854D0E] sm:text-[13px]">
              An active carrier subscription is required to add and manage fleet
              vehicles.
            </span>
          </div>
          <Link
            to={ROUTES.SUBSCRIPTION}
            className="shrink-0 rounded-btn bg-rust px-4 py-2 font-archivo text-xs font-bold text-white no-underline hover:bg-primary-hover"
          >
            Activate Subscription →
          </Link>
        </div>
      )}

      {/* ── Search & Filters Bar ── */}
      <div className="flex flex-col justify-between gap-3 rounded-card border border-line bg-white p-3.5 shadow-sm sm:flex-row sm:items-center">
        <div className="relative max-w-md flex-1">
          <Search
            size={15}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="text"
            data-testid="vehicle-search-input"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by registration, category, body type..."
            className="focus:ring-brand-ring/20 h-10 w-full rounded-btn border border-line bg-white pr-8 pl-9 font-archivo text-[13px] text-ink outline-none placeholder:text-ink-muted focus:border-rust focus:ring-2"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer font-mono text-xs text-ink-muted hover:text-ink"
            >
              ✕
            </button>
          )}
        </div>

        {isFiltered && (
          <button
            onClick={handleClearFilters}
            className="cursor-pointer self-start font-archivo text-[12px] font-bold text-rust hover:underline sm:self-auto"
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* ── Status Filter Tabs ── */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: 'ALL', label: 'ALL', count: summary.total },
            { key: 'AVAILABLE', label: 'AVAILABLE', count: summary.available },
            {
              key: 'ON_ASSIGNMENT',
              label: 'ON ASSIGNMENT',
              count: summary.onAssignment,
            },
            {
              key: 'UNAVAILABLE',
              label: 'UNAVAILABLE',
              count: summary.unavailable,
            },
          ] as const
        ).map((tab) => {
          const isActive = filter === tab.key;
          return (
            <button
              key={tab.key}
              data-testid={`filter-tab-${tab.key.toLowerCase()}`}
              onClick={() => {
                setFilter(tab.key);
                setCurrentPage(1);
              }}
              className={`h-8 cursor-pointer rounded-chip border px-3.5 py-1 font-mono text-[11px] font-semibold tracking-[0.06em] uppercase transition-colors duration-150 ${
                isActive
                  ? 'border-rust bg-rust text-white shadow-sm'
                  : 'border-line bg-white text-ink hover:border-rust hover:text-rust'
              }`}
            >
              {tab.label} · {tab.count}
            </button>
          );
        })}
      </div>

      {/* ── Vehicles Table / Empty State ── */}
      {paginatedVehicles.length === 0 ? (
        <EmptyState
          title={
            isFiltered ? 'No Matching Vehicles Found' : 'No Vehicles in Fleet'
          }
          description={
            isFiltered
              ? 'No fleet vehicles match your current search and status filter criteria.'
              : 'You have not added any vehicles to your workspace fleet yet.'
          }
          actionLabel={isFiltered ? 'Clear Filters' : '+ Add Vehicle'}
          onAction={isFiltered ? handleClearFilters : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-card border border-line bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table
              data-testid="vehicles-table"
              className="w-full min-w-[700px] border-collapse"
            >
              <thead>
                <tr className="border-b border-line bg-surface-subtle text-left">
                  <th className="w-[20%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Registration
                  </th>
                  <th className="w-[25%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Category / Body
                  </th>
                  <th className="w-[20%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Payload · Volume
                  </th>
                  <th className="w-[18%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Verification
                  </th>
                  <th className="w-[17%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Availability
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedVehicles.map((v, index) => {
                  const isLast = index === paginatedVehicles.length - 1;
                  const bodyDisplay = v.bodyType
                    ? v.bodyType.replace(/_/g, ' ')
                    : '';
                  return (
                    <tr
                      key={v.id}
                      data-testid={`vehicle-row-${v.registrationNumber}`}
                      className={`h-[56px] transition-colors hover:bg-surface-subtle/50 ${isLast ? '' : 'border-b border-line/60'}`}
                    >
                      {/* REGISTRATION */}
                      <td className="px-4 py-3.5 font-mono text-[14px] font-bold text-ink">
                        <Link
                          to={`/vehicles/${encodeURIComponent(v.registrationNumber || v.id)}`}
                          className="text-rust no-underline hover:underline"
                        >
                          {v.registrationNumber}
                        </Link>
                      </td>

                      {/* CATEGORY / BODY */}
                      <td className="px-4 py-3.5 font-archivo text-[13.5px] font-medium text-ink">
                        <div>{v.categoryName || 'Standard Truck'}</div>
                        {bodyDisplay && (
                          <div className="font-mono text-[11px] text-ink-muted uppercase">
                            {bodyDisplay}
                          </div>
                        )}
                      </td>

                      {/* PAYLOAD · VOLUME */}
                      <td className="px-4 py-3.5 font-mono text-[13px] font-bold text-ink tabular-nums">
                        {v.capacity.payloadTonnes.toFixed(1)} t ·{' '}
                        {v.capacity.volumeM3} m³
                      </td>

                      {/* VERIFICATION */}
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          status={v.verificationStatus}
                          descriptor={resolveVehicleVerification(
                            v.verificationStatus,
                          )}
                        />
                      </td>

                      {/* AVAILABILITY */}
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          status={v.status}
                          descriptor={resolveVehicleAvailability(v.status)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-line/60 px-4 py-3">
              <span className="font-archivo text-xs text-ink-muted">
                Showing page {currentPage} of {totalPages} (
                {filteredVehicles.length} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="cursor-pointer rounded-btn border border-line bg-white px-3 py-1 font-mono text-xs font-semibold uppercase hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
                >
                  &larr; Prev
                </button>
                <button
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={currentPage === totalPages}
                  className="cursor-pointer rounded-btn border border-line bg-white px-3 py-1 font-mono text-xs font-semibold uppercase hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next &rarr;
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Bottom Fleet Summary Stat Cards ── */}
      <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-3">
        <div className="rounded-card border border-line bg-white p-5 shadow-sm">
          <div className="font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
            Total Vehicles
          </div>
          <div className="my-1.5 font-archivo text-[34px] leading-tight font-extrabold text-ink tabular-nums">
            {summary.total}
          </div>
          <div className="font-archivo text-[12.5px] font-medium text-ink-muted">
            {summary.available} available for immediate booking
          </div>
        </div>

        <div className="rounded-card border border-line bg-white p-5 shadow-sm">
          <div className="font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
            Verified Fleet
          </div>
          <div className="my-1.5 font-archivo text-[34px] leading-tight font-extrabold text-sage tabular-nums">
            {summary.verifiedCount}
          </div>
          <div className="font-archivo text-[12.5px] font-medium text-ink-muted">
            RC and compliance documents approved
          </div>
        </div>

        <div className="rounded-card border border-line bg-white p-5 shadow-sm">
          <div className="font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
            On Assignment
          </div>
          <div className="my-1.5 font-archivo text-[34px] leading-tight font-extrabold text-ink tabular-nums">
            {summary.onAssignment}
          </div>
          <div className="font-archivo text-[12.5px] font-medium text-ink-muted">
            Active dispatch and transit consignments
          </div>
        </div>
      </div>
    </div>
  );
};

export default VehiclesPage;
