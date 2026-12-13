'use client';

import { useState, useEffect, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Boxes, CheckCircle2, AlertCircle } from 'lucide-react';
import { listingService, subscriptionService } from '@/services';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@vt/ui/components/skeleton';
import { SubscriptionStatusBanner } from '@/features/listings/components/subscription-status-banner';
import { CreateListingDialog } from '@/features/listings/components/create-listing-dialog';
import { ListingTable } from '@/features/listings/components/listing-table';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { isValidUuid } from '@/lib/api-client';
import { vendorQueryKeys } from '@/features/query/keys';

export default function ListingsPage() {
  const router = useRouter();
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const queryClient = useQueryClient();
  const businessId =
    (activeBusinessId && isValidUuid(activeBusinessId)
      ? activeBusinessId
      : '') ||
    (user?.business?.id && isValidUuid(user.business.id)
      ? user.business.id
      : '');
  const listingsQuery = useQuery({
    queryKey: vendorQueryKeys.listings(user?.id ?? '', businessId),
    queryFn: () => listingService.getMyListings(businessId),
    enabled: status === 'authenticated' && Boolean(user?.id && businessId),
  });
  const listings = listingsQuery.data ?? [];
  const allowanceKey = vendorQueryKeys.priceEditAllowance(
    user?.id ?? '',
    businessId,
  );
  const allowanceQuery = useQuery({
    queryKey: allowanceKey,
    queryFn: () => listingService.getPriceEditAllowance(businessId),
    enabled: status === 'authenticated' && Boolean(user?.id && businessId),
  });
  const subscriptionKey = vendorQueryKeys.listingSubscription(
    user?.id ?? '',
    businessId,
  );
  const subscriptionQuery = useQuery({
    queryKey: subscriptionKey,
    queryFn: () => subscriptionService.getCurrentSubscription(businessId),
    enabled: status === 'authenticated' && Boolean(user?.id && businessId),
  });
  const allowance = allowanceQuery.data;
  const subscription = subscriptionQuery.data;

  // Tab & search filters
  const [activeTab, setActiveTab] = useState<
    'all' | 'active' | 'draft' | 'out_of_stock'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');

  const hasRegisteredBusiness = Boolean(
    (user?.business?.id && isValidUuid(user.business.id)) ||
    (activeBusinessId && isValidUuid(activeBusinessId)),
  );

  // Auth gate: redirect unauthenticated visitors to login, and unregistered visitors to onboarding
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/login?redirect=/listings');
    } else if (status === 'authenticated' && !hasRegisteredBusiness) {
      router.replace('/onboarding');
    }
  }, [status, hasRegisteredBusiness, router]);

  const loadData = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: vendorQueryKeys.listings(user?.id ?? '', businessId),
      }),
      queryClient.invalidateQueries({
        queryKey: vendorQueryKeys.catalogueProducts,
      }),
      queryClient.invalidateQueries({
        queryKey: vendorQueryKeys.priceEditAllowance(
          user?.id ?? '',
          businessId,
        ),
      }),
      queryClient.invalidateQueries({
        queryKey: vendorQueryKeys.listingSubscription(
          user?.id ?? '',
          businessId,
        ),
      }),
    ]);
  }, [businessId, queryClient, user?.id]);

  // Filter listings by tab and search
  const filteredListings = listings.filter((item) => {
    if (activeTab === 'active' && item.status !== 'active') return false;
    if (activeTab === 'draft' && item.status !== 'draft') return false;
    if (activeTab === 'out_of_stock' && item.status !== 'out_of_stock')
      return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      return (
        item.title.toLowerCase().includes(q) ||
        item.commodity.toLowerCase().includes(q) ||
        item.originLocation.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const activeCount = listings.filter((l) => l.status === 'active').length;
  const draftCount = listings.filter((l) => l.status === 'draft').length;
  const oosCount = listings.filter((l) => l.status === 'out_of_stock').length;

  return (
    <div className="container mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Breadcrumb & Header */}
      <div className="space-y-2">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 font-mono text-xs text-[#526A5B]"
        >
          <Link href="/" className="transition-colors hover:text-[#104426]">
            Dashboard
          </Link>
          <span>/</span>
          <span className="font-bold text-[#112218]">My Listings</span>
        </nav>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-space flex items-center gap-2.5 text-2xl font-bold tracking-tight text-[#112218] sm:text-3xl">
              <Boxes className="h-7 w-7 text-[#165B33]" />
              My Seller Listings &amp; Inventory
            </h1>
            <p className="mt-1 font-sans text-sm text-[#475D50]">
              Publish bulk commodity lots, manage stock levels, and adjust daily
              asking prices within PRD limits.
            </p>
          </div>

          {subscription && (
            <div className="shrink-0">
              <CreateListingDialog
                subscription={subscription}
                onListingCreated={loadData}
              />
            </div>
          )}
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="shadow-earth-sm space-y-1 rounded-lg border border-[#D7E4DC] bg-white p-4">
          <span className="block font-mono text-[10px] text-[#526A5B] uppercase">
            Published Lots
          </span>
          <div className="font-space num-tabular text-2xl font-bold text-[#112218]">
            {activeCount}
          </div>
          <span className="flex items-center gap-1 font-mono text-[11px] text-[#15803D]">
            <CheckCircle2 className="h-3 w-3" /> Live in marketplace
          </span>
        </div>

        <div className="shadow-earth-sm space-y-1 rounded-lg border border-[#D7E4DC] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] text-[#526A5B] uppercase">
              Daily Price Edits
            </span>
            <Badge
              variant={
                allowance?.remainingToday === 0 ? 'destructive' : 'outline'
              }
              className="font-mono text-[10px]"
            >
              IST Limit
            </Badge>
          </div>
          <div className="font-space num-tabular text-2xl font-bold text-[#104426]">
            {allowance
              ? `${allowance.remainingToday} / ${allowance.limit}`
              : '—'}
          </div>
          <span className="font-mono text-[11px] text-[#526A5B]">
            {allowanceQuery.isError
              ? 'Quota unavailable'
              : !allowance
                ? 'Checking quota'
                : allowance.remainingToday > 0
                  ? 'Updates left today'
                  : 'Limit reached for today'}
          </span>
        </div>

        <div className="shadow-earth-sm space-y-1 rounded-lg border border-[#D7E4DC] bg-white p-4">
          <span className="block font-mono text-[10px] text-[#526A5B] uppercase">
            Subscription
          </span>
          <div className="font-space text-2xl font-bold text-[#112218]">
            {subscriptionQuery.isError
              ? 'Unavailable'
              : subscription?.entitlementActive &&
                  subscription.status === 'active'
                ? 'Active'
                : subscription?.status === 'none'
                  ? 'No Plan'
                  : subscription
                    ? 'Inactive'
                    : 'Checking…'}
          </div>
          <span className="font-mono text-[11px] text-[#475D50]">
            {subscriptionQuery.isError
              ? 'Plan could not be loaded'
              : subscription?.entitlementActive &&
                  subscription.status === 'active'
                ? 'Publication entitled'
                : subscription?.status === 'none'
                  ? 'Subscription required to publish'
                  : subscription
                    ? 'Restricted from publishing'
                    : 'Checking entitlement'}
          </span>
        </div>

        <div className="shadow-earth-sm space-y-1 rounded-lg border border-[#D7E4DC] bg-white p-4">
          <span className="block font-mono text-[10px] text-[#526A5B] uppercase">
            Total Lots Owned
          </span>
          <div className="font-space num-tabular text-2xl font-bold text-[#112218]">
            {listings.length}
          </div>
          <span className="font-mono text-[11px] text-[#526A5B]">
            Across Odisha mandis
          </span>
        </div>
      </div>

      {/* Unregistered Business Prompt (Option A) */}
      {!user?.business && (
        <div className="flex flex-col items-start justify-between gap-4 rounded-lg border border-[#165B33] bg-[#F6F9F7] p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3 sm:items-center">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#165B33] sm:mt-0" />
            <div>
              <p className="font-space text-sm font-bold text-[#112218]">
                Business Registration Required
              </p>
              <p className="text-xs text-[#475D50]">
                You are signed in as{' '}
                <span className="font-mono font-bold">{user?.email}</span>.
                Register or link your merchant business to publish wholesale
                commodity listings.
              </p>
            </div>
          </div>
          <Button
            asChild
            size="sm"
            className="shrink-0 bg-[#165B33] text-white hover:bg-[#104426]"
          >
            <Link href="/profile">Register Business</Link>
          </Button>
        </div>
      )}

      {/* Subscription Status & Entitlement Override */}
      {subscription && <SubscriptionStatusBanner subscription={subscription} />}

      {/* Table Filter Tabs & Search */}
      <div className="flex flex-col items-stretch justify-between gap-3 pt-2 sm:flex-row sm:items-center">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`rounded border px-3 py-1.5 font-mono text-xs font-bold transition-colors ${
              activeTab === 'all'
                ? 'shadow-stamp-sm border-[#104426] bg-[#165B33] text-white'
                : 'border-[#D7E4DC] bg-white text-[#475D50] hover:border-[#165B33]'
            }`}
          >
            All Lots ({listings.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`rounded border px-3 py-1.5 font-mono text-xs font-bold transition-colors ${
              activeTab === 'active'
                ? 'shadow-stamp-sm border-[#104426] bg-[#165B33] text-white'
                : 'border-[#D7E4DC] bg-white text-[#475D50] hover:border-[#165B33]'
            }`}
          >
            Active ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('draft')}
            className={`rounded border px-3 py-1.5 font-mono text-xs font-bold transition-colors ${
              activeTab === 'draft'
                ? 'shadow-stamp-sm border-[#104426] bg-[#165B33] text-white'
                : 'border-[#D7E4DC] bg-white text-[#475D50] hover:border-[#165B33]'
            }`}
          >
            Drafts ({draftCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('out_of_stock')}
            className={`rounded border px-3 py-1.5 font-mono text-xs font-bold transition-colors ${
              activeTab === 'out_of_stock'
                ? 'shadow-stamp-sm border-[#104426] bg-[#165B33] text-white'
                : 'border-[#D7E4DC] bg-white text-[#475D50] hover:border-[#165B33]'
            }`}
          >
            Out of Stock ({oosCount})
          </button>
        </div>

        <div className="w-full sm:w-64">
          <Input
            type="text"
            placeholder="Search my listings..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-9 border border-[#D7E4DC] bg-white font-mono text-xs"
          />
        </div>
      </div>

      {/* Main Listings Table */}
      {listingsQuery.isError ? (
        <div
          role="alert"
          className="rounded border border-red-700 bg-red-50 p-4 text-sm text-red-900"
        >
          Could not load listings.{' '}
          {listingsQuery.error instanceof Error
            ? listingsQuery.error.message
            : 'Please try again.'}
          <Button
            type="button"
            variant="outline"
            className="ml-3"
            onClick={() => void listingsQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : allowanceQuery.isError || subscriptionQuery.isError ? (
        <div
          role="alert"
          className="rounded border border-red-700 bg-red-50 p-4 text-sm text-red-900"
        >
          Could not load the price-edit quota or subscription for this business.
          <Button
            type="button"
            variant="outline"
            className="ml-3"
            onClick={() =>
              void Promise.all([
                allowanceQuery.refetch(),
                subscriptionQuery.refetch(),
              ])
            }
          >
            Retry
          </Button>
        </div>
      ) : listingsQuery.isPending ||
        allowanceQuery.isPending ||
        subscriptionQuery.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : allowance && subscription ? (
        <ListingTable
          listings={filteredListings}
          allowance={allowance}
          onRefresh={loadData}
          onCreateNewClick={
            subscription
              ? () => {
                  const btn = document.querySelector(
                    "[aria-haspopup='dialog']",
                  ) as HTMLElement;
                  btn?.click();
                }
              : undefined
          }
        />
      ) : null}
    </div>
  );
}
