'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { listingService, subscriptionService } from '@/services';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@vt/ui/components/skeleton';
import { CreateListingDialog } from '@/features/listings/components/create-listing-dialog';
import { ListingTable } from '@/features/listings/components/listing-table';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { isValidUuid } from '@/lib/api-client';
import { vendorQueryKeys } from '@/features/query/keys';
import {
  matchesFilter,
  visibleListings,
  type ListingFilter,
  type ListingSort,
} from '@/features/listings/listing-view';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

export default function ListingsPage() {
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  return (
    <ScopedListings
      key={`${status}:${user?.id}:${activeBusinessId || user?.business?.id}`}
    />
  );
}
function ScopedListings() {
  const workflowError = useWorkflowError();

  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const router = useRouter();
  const { user, status } = useAuth();
  const { activeBusinessId, hasCapability } = useWorkspace();
  const queryClient = useQueryClient();
  const createTrigger = useRef<HTMLButtonElement>(null);
  const businessId =
    activeBusinessId && isValidUuid(activeBusinessId)
      ? activeBusinessId
      : user?.business?.id && isValidUuid(user.business.id)
        ? user.business.id
        : '';
  const canSell = hasCapability('SELLER');
  const enabled =
    status === 'authenticated' && !!user?.id && !!businessId && canSell;
  const listingsQuery = useQuery({
    queryKey: vendorQueryKeys.listings(user?.id ?? '', businessId),
    queryFn: () => listingService.getMyListings(businessId),
    enabled,
  });
  const allowanceQuery = useQuery({
    queryKey: vendorQueryKeys.priceEditAllowance(user?.id ?? '', businessId),
    queryFn: () => listingService.getPriceEditAllowance(businessId),
    enabled,
  });
  const subscriptionQuery = useQuery({
    queryKey: vendorQueryKeys.listingSubscription(user?.id ?? '', businessId),
    queryFn: () => subscriptionService.getCurrentSubscription(businessId),
    enabled,
  });
  const [filter, setFilter] = useState<ListingFilter>('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<ListingSort>('newest');
  const listings = (listingsQuery.data ?? []).filter(
    (lot) => lot.sellerId === businessId,
  );
  const visible = visibleListings(listings, filter, search, sort);
  const readValid = listingsQuery.isSuccess && !listingsQuery.isFetching;
  const subscription =
    !subscriptionQuery.isError && !subscriptionQuery.isFetching
      ? subscriptionQuery.data
      : undefined;
  const allowance =
    !allowanceQuery.isError && !allowanceQuery.isFetching
      ? allowanceQuery.data
      : undefined;
  const entitled =
    subscription?.status === 'active' && subscription.entitlementActive;
  const refreshListings = listingsQuery.refetch;
  const loadData = useCallback(async () => {
    const result = await refreshListings();
    if (result.isError) throw result.error;
    void queryClient.invalidateQueries({
      queryKey: vendorQueryKeys.catalogueProducts,
    });
    void queryClient.invalidateQueries({
      queryKey: vendorQueryKeys.priceEditAllowance(user?.id ?? '', businessId),
    });
    void queryClient.invalidateQueries({
      queryKey: vendorQueryKeys.listingSubscription(user?.id ?? '', businessId),
    });
  }, [refreshListings, queryClient, user?.id, businessId]);
  useEffect(() => {
    if (status === 'unauthenticated')
      router.replace('/login?redirect=/listings');
    else if (status === 'authenticated' && !businessId)
      router.replace('/onboarding');
  }, [status, businessId, router]);
  if (!enabled)
    return (
      <p role="status" className="p-6 text-sm text-muted-foreground">
        {status === 'loading'
          ? vt('m6cf3610abca3')
          : !canSell
            ? vt('m71ef6c8ebd81')
            : vt('mc8a775795f2d')}
      </p>
    );
  const filters: { key: ListingFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'published', label: 'Published' },
    { key: 'draft', label: 'Drafts' },
    { key: 'out_of_stock', label: 'Out of stock' },
    { key: 'inactive', label: 'Inactive' },
  ];
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-muted-foreground">
            {user?.business?.name || user?.businessName}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            {vt('mdb849f91bd40')}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {vt('m1a8a4d91cd75')}
          </p>
        </div>
        {subscription ? (
          <CreateListingDialog
            subscription={subscription}
            onListingCreated={() => {
              void loadData().catch(() => {});
            }}
            trigger={
              <Button ref={createTrigger} size="lg">
                <Plus aria-hidden="true" className="h-4 w-4" />
                {vt('m308ff022377e')}
              </Button>
            }
          />
        ) : (
          <Button size="lg" disabled title={vt('m481cf23eee8c')}>
            {subscriptionQuery.isError
              ? vt('m8203ef6bdbac')
              : vt('mdae829dc2e42')}
          </Button>
        )}
      </header>
      <details className="rounded-xl border bg-card px-4 py-2 text-sm">
        <summary className="min-h-11 cursor-pointer py-3 text-muted-foreground">
          {subscriptionQuery.isError
            ? vt('m897f33fc0789')
            : subscription
              ? entitled
                ? vt('md0426e9bb06e')
                : vt('mfee263dc6a0c')
              : vt('me7a26d4aa74b')}{' '}
          ·{' '}
          {allowance
            ? vt('m38b41db01de6', { v0: allowance.remainingToday })
            : allowanceQuery.isError
              ? vt('m20fbf5cd1cd3')
              : vt('m94dca78c7184')}
        </summary>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
          <p>
            {allowance
              ? vt('m9b646eff6949', {
                  v0: allowance.remainingToday,
                  v1: allowance.limit,
                })
              : vt('m84fc743ac356')}
          </p>
          <Link
            href="/subscription"
            className="inline-flex min-h-11 items-center font-semibold text-primary underline"
          >
            {vt('m9041c6aa2c3d')}
          </Link>
        </div>
      </details>
      {(allowanceQuery.isError || subscriptionQuery.isError) && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <p>
            {vt('m76226a965761')}{' '}
            {allowanceQuery.isError ? vt('m4b9ca67ac3dd') : ''}
            {subscriptionQuery.isError ? vt('m1f300c3172aa') : ''}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              if (allowanceQuery.isError) void allowanceQuery.refetch();
              if (subscriptionQuery.isError) void subscriptionQuery.refetch();
            }}
          >
            {vt('mc5e831666ba1')}
          </Button>
        </div>
      )}
      {subscription && !entitled && (
        <p className="rounded-xl border bg-accent/30 p-4 text-sm">
          {vt('mf0c6a3753dfd')}{' '}
          <Link
            href="/subscription"
            className="font-semibold text-primary underline"
          >
            {vt('m37709f040336')}
          </Link>
        </p>
      )}
      <section
        aria-label={vt('m740a327fa5ef')}
        className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5"
      >
        <div className="grid gap-4 md:grid-cols-[1fr_220px]">
          <div className="space-y-2">
            <label htmlFor="listing-search" className="text-sm font-semibold">
              {vt('m26e677d00db4')}
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="absolute top-3 left-3 h-4 w-4 text-muted-foreground"
              />
              <Input
                id="listing-search"
                type="search"
                className="min-h-11 pl-9"
                placeholder={vt('madc76a527362')}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <label
              htmlFor="listing-sort"
              className="sr-only text-sm font-semibold md:not-sr-only"
            >
              {vt('m4aa3cd305dd0')}
            </label>
            <select
              id="listing-sort"
              className="min-h-11 w-full rounded-lg border bg-background px-3 text-sm"
              value={sort}
              onChange={(event) => setSort(event.target.value as ListingSort)}
            >
              <option value="newest">{vt('mffb6f5764bdd')}</option>
              <option value="oldest">{vt('m6e2ebdab3c02')}</option>
              <option value="name">{vt('mbfa93eb4d4fe')}</option>
            </select>
          </div>
        </div>
        <div aria-label={vt('md0c39f7191ce')} className="flex flex-wrap gap-2">
          {filters.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={filter === item.key}
              onClick={() => setFilter(item.key)}
              className={`min-h-11 rounded-lg border px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary ${filter === item.key ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:bg-accent'}`}
            >
              {workflowText(item.label)}{' '}
              <span className="ml-1 text-xs">
                {listingsQuery.data !== undefined && !listingsQuery.isError
                  ? listings.filter((lot) => matchesFilter(lot, item.key))
                      .length
                  : '—'}
              </span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          {(search || filter !== 'all') && visible.length > 0 && (
            <button
              type="button"
              className="min-h-11 font-semibold text-primary underline"
              onClick={() => {
                setSearch('');
                setFilter('all');
              }}
            >
              {vt('m7179ea0035fc')}
            </button>
          )}
        </div>
      </section>
      {listingsQuery.isError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
        >
          <p>
            {listingsQuery.data ? vt('m41f4004d52b1') : vt('md4ced9dd4773')}{' '}
            {workflowError(listingsQuery.error)}
          </p>
          <Button
            variant="outline"
            onClick={() => void listingsQuery.refetch()}
          >
            {vt('m310e104d408a')}
          </Button>
        </div>
      )}
      {listingsQuery.isFetching && (
        <p role="status" className="text-sm text-muted-foreground">
          {vt('m8e1b6a12db0b')}
        </p>
      )}
      {listingsQuery.isPending && !listingsQuery.data ? (
        <div aria-label={vt('m07cc1f388108')} className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (
        listingsQuery.data !== undefined && (
          <ListingTable
            listings={visible}
            allowance={allowance}
            onRefresh={loadData}
            canManage={readValid}
            canPublish={readValid && !!entitled}
            publishBlocker={
              !readValid
                ? 'Refresh inventory before publishing.'
                : !subscription
                  ? 'Subscription check unavailable.'
                  : !entitled
                    ? 'An active subscription is required.'
                    : undefined
            }
            inventoryEmpty={listings.length === 0}
            onClearFilters={() => {
              setSearch('');
              setFilter('all');
            }}
            onCreateNewClick={
              subscription ? () => createTrigger.current?.click() : undefined
            }
          />
        )
      )}
      <p className="text-xs text-muted-foreground">{vt('mb8268272cd65')}</p>
    </div>
  );
}
