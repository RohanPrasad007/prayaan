'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  PackageSearch,
  Truck,
  Plus,
  ArrowRight,
  Building2,
  FileText,
  Boxes,
  CheckCircle2,
  Factory,
  Edit3,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useAuth } from '@/features/auth/auth-context';
import { isValidUuid } from '@/lib/api-client';
import { TrustBadge } from '@/components/shared/TrustBadge';
import { orderService, listingService, negotiationService } from '@/services';
import { vendorQueryKeys } from '@/features/query/keys';
import { cn } from '@/lib/utils';

export function WorkspaceDashboard() {
  const router = useRouter();
  const { user, status } = useAuth();
  const {
    currentUser,
    activeWorkspace,
    setActiveWorkspace,
    activeBusinessId,
    hasCapability,
  } = useWorkspace();

  const businessId =
    (activeBusinessId && isValidUuid(activeBusinessId)
      ? activeBusinessId
      : '') ||
    (user?.business?.id && isValidUuid(user.business.id)
      ? user.business.id
      : '');
  const hasRegisteredBusiness = Boolean(businessId);

  useEffect(() => {
    if (status === 'authenticated' && !hasRegisteredBusiness) {
      router.replace('/onboarding');
    }
  }, [status, hasRegisteredBusiness, router]);

  const canBuy = hasCapability('BUYER');
  const canSell = hasCapability('SELLER');
  const activeTab = activeWorkspace;
  const handleTabChange = (tab: 'BUYER' | 'SELLER') => setActiveWorkspace(tab);

  const queryEnabled =
    status === 'authenticated' &&
    Boolean(user?.id && businessId) &&
    (canBuy || canSell);

  const ordersQuery = useQuery({
    queryKey: vendorQueryKeys.orders(user?.id ?? '', businessId),
    queryFn: () => orderService.getOrders(businessId),
    enabled: queryEnabled,
  });

  const listingsQuery = useQuery({
    queryKey: vendorQueryKeys.listings(user?.id ?? '', businessId),
    queryFn: () => listingService.getMyListings(businessId),
    enabled: queryEnabled && activeTab === 'SELLER',
  });

  const allowanceQuery = useQuery({
    queryKey: vendorQueryKeys.priceEditAllowance(user?.id ?? '', businessId),
    queryFn: () => listingService.getPriceEditAllowance(businessId),
    enabled: queryEnabled && activeTab === 'SELLER',
  });

  const threadsQuery = useQuery({
    queryKey: vendorQueryKeys.tradeSummary(user?.id ?? '', businessId),
    queryFn: () => negotiationService.getNegotiations(businessId),
    enabled: queryEnabled,
  });

  const orders = (ordersQuery.data ?? []).filter((order) =>
    activeTab === 'BUYER'
      ? order.buyerId === businessId
      : order.consignments.some(
          (consignment) => consignment.supplierId === businessId,
        ),
  );
  const listings = listingsQuery.data ?? [];
  const threads = (threadsQuery.data ?? []).filter((thread) =>
    activeTab === 'BUYER'
      ? thread.buyerId === businessId
      : thread.sellerId === businessId,
  );
  const allowance = allowanceQuery.data;
  const dashboardQueries =
    activeTab === 'BUYER'
      ? [ordersQuery, threadsQuery]
      : [ordersQuery, threadsQuery, listingsQuery, allowanceQuery];
  const failedQueries = dashboardQueries.filter((query) => query.isError);

  const activeBuyerOrders = orders.filter(
    (o) => !['delivered', 'cancelled'].includes(o.status),
  );
  const inTransitOrders = orders.filter((o) =>
    ['in_transit', 'ready_for_dispatch', 'assigned'].includes(o.status),
  );
  const totalOrderValue = orders.reduce(
    (sum, o) => sum + (o.aggregateGoodsAmount || 0),
    0,
  );
  const activeNegotiations = threads.filter((t) => t.status === 'open');
  const activeListings = listings.filter((l) => l.status === 'active');

  return (
    <div className="container mx-auto space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Workspace Header Strip with In-Page Segmented Switcher */}
      <div className="shadow-earth flex flex-col gap-4 rounded-xl border border-border bg-gradient-to-r from-card via-accent/30 to-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted p-1 font-mono text-xs">
            {canBuy && (
              <button
                type="button"
                aria-pressed={activeTab === 'BUYER'}
                onClick={() => handleTabChange('BUYER')}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-md px-4 py-2 font-semibold transition-all',
                  activeTab === 'BUYER'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:bg-card hover:text-foreground',
                )}
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>Buying (Procurement Desk)</span>
              </button>
            )}

            {canSell && (
              <button
                type="button"
                aria-pressed={activeTab === 'SELLER'}
                onClick={() => handleTabChange('SELLER')}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-md px-4 py-2 font-semibold transition-all',
                  activeTab === 'SELLER'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:bg-card hover:text-foreground',
                )}
              >
                <Factory className="h-3.5 w-3.5" />
                <span>Selling (Supplier Hub)</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[#16A34A]" />
            <span>Authorized Vendor Workspace</span>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={activeTab === 'BUYER' ? 'default' : 'info'}
                className="font-mono text-xs font-bold"
              >
                {activeTab === 'BUYER'
                  ? 'PROCUREMENT DESK (BUYING)'
                  : 'SUPPLIER HUB (SELLING)'}
              </Badge>
              <span className="font-mono text-xs text-muted-foreground">
                Unified Identity
              </span>
            </div>

            <h1 className="font-space text-2xl font-bold text-foreground sm:text-3xl">
              {activeTab === 'BUYER'
                ? 'Enterprise Procurement & Inbound Logistics'
                : 'Factory Dispatch & Supplier Fulfillment Hub'}
            </h1>

            <p className="max-w-2xl font-sans text-xs text-muted-foreground sm:text-sm">
              {activeTab === 'BUYER'
                ? 'Sourcing raw inventory in bulk, reviewing competitive factory quotes, managing inward orders, and tracking inbound corridor consignments.'
                : 'Publishing finished lots, updating daily asking rates, responding to enterprise buyer RFQs & quotations, and managing outward dispatches.'}
            </p>
          </div>

          <div className="shrink-0">
            {activeTab === 'BUYER' ? (
              <Button
                asChild
                className="font-space h-11 px-5 text-xs font-semibold sm:text-sm"
              >
                <Link href="/rfqs">
                  <Plus className="mr-1.5 h-4 w-4" />
                  Post Buy Requirement (RFQ)
                </Link>
              </Button>
            ) : (
              <Button
                asChild
                className="font-space h-11 px-5 text-xs font-semibold sm:text-sm"
              >
                <Link href="/listings">
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add New Product Lot
                </Link>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Merchant Identity & Credentials Card */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 font-mono text-xs shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/25 bg-accent font-bold text-primary">
            {activeTab === 'BUYER' ? (
              <Building2 className="h-4 w-4" />
            ) : (
              <Factory className="h-4 w-4" />
            )}
          </div>
          <div>
            <div className="font-bold text-foreground">
              {user?.businessName ||
                user?.business?.name ||
                currentUser.companyName}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {user?.business?.gstin || currentUser.gstin ? (
                <>
                  GSTIN:{' '}
                  <strong className="text-foreground">
                    {user?.business?.gstin || currentUser.gstin}
                  </strong>{' '}
                  •{' '}
                </>
              ) : null}
              Contact: {user?.contactPerson || user?.email || 'Merchant'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'BUYER' ? (
            <>
              <TrustBadge type="gstn_verified" label="Business Active" />
              <TrustBadge type="escrow_active" label="Demo Checkout Ready" />
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#86EFAC] bg-[#DCFCE7] px-2.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
                <CheckCircle2 className="h-3 w-3" /> Daily Rate Updates:{' '}
                {allowance
                  ? `${allowance.remainingToday} of ${allowance.limit} Left`
                  : '—'}
              </span>
              <TrustBadge type="pack_verified" label="Supplier Workspace" />
            </>
          )}
        </div>
      </div>

      {failedQueries.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-sm"
        >
          <p>Some dashboard data could not be loaded.</p>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              void Promise.all(failedQueries.map((query) => query.refetch()))
            }
          >
            Retry dashboard
          </Button>
        </div>
      )}

      {activeTab === 'BUYER' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Card className="space-y-1 border border-[#D7E4DC] bg-white p-4">
              <span className="block font-mono text-[10px] text-[#526A5B] uppercase">
                Active Orders
              </span>
              <div className="font-space text-2xl font-bold text-[#112218]">
                {!ordersQuery.data ? '—' : activeBuyerOrders.length}
              </div>
              <span className="font-mono text-[11px] text-[#15803D]">
                {ordersQuery.data ? orders.length : '—'} total orders
              </span>
            </Card>

            <Card className="space-y-1 border border-[#D7E4DC] bg-white p-4">
              <span className="block font-mono text-[10px] text-[#526A5B] uppercase">
                Active Quotes
              </span>
              <div className="font-space text-2xl font-bold text-[#165B33]">
                {!threadsQuery.data ? '—' : activeNegotiations.length}
              </div>
              <span className="font-mono text-[11px] text-[#104426]">
                Under Direct Negotiation
              </span>
            </Card>

            <Card className="space-y-1 border border-[#D7E4DC] bg-white p-4">
              <span className="block font-mono text-[10px] text-[#526A5B] uppercase">
                In-Transit Shipments
              </span>
              <div className="font-space text-2xl font-bold text-[#15803D]">
                {!ordersQuery.data ? '—' : inTransitOrders.length}
              </div>
              <span className="font-mono text-[11px] text-[#475D50]">
                Dispatched &amp; Assigned
              </span>
            </Card>

            <Card className="space-y-1 border border-[#D7E4DC] bg-white p-4">
              <span className="block font-mono text-[10px] text-[#526A5B] uppercase">
                Order Volume
              </span>
              <div className="font-space num-tabular text-2xl font-bold text-[#104426]">
                {!ordersQuery.data
                  ? '—'
                  : `₹${totalOrderValue.toLocaleString('en-IN')}`}
              </div>
              <span className="font-mono text-[11px] text-[#526A5B]">
                Across Connected Orders
              </span>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="shadow-earth-sm flex flex-col justify-between border border-[#D7E4DC] bg-white">
              <CardHeader className="border-b border-[#D7E4DC] bg-[#F0F5F2] p-5 pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Truck className="h-5 w-5 text-[#165B33]" />
                    <CardTitle className="font-space text-base font-bold text-[#112218]">
                      Recent Procurement Orders
                    </CardTitle>
                  </div>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {ordersQuery.data ? orders.length : '—'} TOTAL
                  </Badge>
                </div>
                <CardDescription className="text-xs text-[#475D50]">
                  Live order status and consignment tracking for your active
                  business.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-3 p-5">
                {!ordersQuery.data ? (
                  <p className="text-sm text-muted-foreground">
                    {ordersQuery.isError ? 'Data unavailable' : 'Loading…'}
                  </p>
                ) : orders.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[#D7E4DC] bg-[#F6F9F7] p-4 text-center font-mono text-xs text-[#526A5B]">
                    No orders placed yet. Browse the catalogue to start
                    sourcing.
                  </p>
                ) : (
                  orders.slice(0, 3).map((ord) => (
                    <Link
                      key={ord.orderId}
                      href={`/orders/${ord.orderId}`}
                      className="block space-y-1 rounded-lg border border-[#D7E4DC] bg-[#F6F9F7] p-3 transition-colors hover:border-[#165B33]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-sm font-bold text-[#112218]">
                          {ord.orderReference}
                        </span>
                        <Badge
                          variant="secondary"
                          className="text-[10px] uppercase"
                        >
                          {ord.status.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between font-mono text-xs text-[#475D50]">
                        <span>{ord.consignments.length} consignment(s)</span>
                        <span className="num-tabular font-bold text-[#112218]">
                          ₹{ord.aggregateGoodsAmount.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </Link>
                  ))
                )}

                <Button
                  asChild
                  variant="outline"
                  className="w-full border border-[#165B33] text-xs font-bold text-[#104426]"
                >
                  <Link href="/orders">
                    <span>Open Orders &amp; Dispatch Queue</span>
                    <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                  </Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="shadow-earth-sm flex flex-col justify-between border border-[#D7E4DC] bg-white">
              <CardHeader className="border-b border-[#D7E4DC] bg-[#F0F5F2] p-5 pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-[#165B33]" />
                    <CardTitle className="font-space text-base font-bold text-[#112218]">
                      Active Trade Conversations
                    </CardTitle>
                  </div>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {threadsQuery.data ? threads.length : '—'} THREADS
                  </Badge>
                </div>
                <CardDescription className="text-xs text-[#475D50]">
                  Recent supplier quote negotiations and commercial offers.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-3 p-5">
                {!threadsQuery.data ? (
                  <p className="text-sm text-muted-foreground">
                    {threadsQuery.isError ? 'Data unavailable' : 'Loading…'}
                  </p>
                ) : threads.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[#D7E4DC] bg-[#F6F9F7] p-4 text-center font-mono text-xs text-[#526A5B]">
                    No active negotiations yet. Request a quote from any
                    listing.
                  </p>
                ) : (
                  threads.slice(0, 3).map((t) => (
                    <Link
                      key={t.id}
                      href="/negotiations"
                      className="block space-y-1 rounded-lg border border-[#D7E4DC] bg-[#F6F9F7] p-3 transition-colors hover:border-[#165B33]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="truncate text-sm font-bold text-[#112218]">
                          {t.productTitle}
                        </span>
                        <Badge
                          variant="secondary"
                          className="text-[10px] uppercase"
                        >
                          {t.status.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <div className="font-mono text-xs text-[#475D50]">
                        {t.sellerName}
                      </div>
                    </Link>
                  ))
                )}

                <Button
                  asChild
                  variant="outline"
                  className="w-full border border-[#165B33] text-xs font-bold text-[#104426]"
                >
                  <Link href="/subscription">
                    <span>Manage Subscription &amp; Plan</span>
                    <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D7E4DC] bg-[#F6F9F7] p-4">
            <div className="flex items-center gap-2">
              <PackageSearch className="h-5 w-5 text-[#165B33]" />
              <span className="font-space text-sm font-bold text-[#112218]">
                Looking to source wholesale lots or negotiate bulk pricing?
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="border-[#165B33] font-bold text-[#104426]"
              >
                <Link href="/catalogue">Browse Wholesale Catalogue</Link>
              </Button>
              <Button
                asChild
                size="sm"
                className="bg-[#165B33] font-bold text-white hover:bg-[#104426]"
              >
                <Link href="/negotiations">Open Trade Chat &amp; Deals</Link>
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Card className="space-y-1 border border-[#D7E4DC] bg-white p-4">
              <span className="block font-mono text-[10px] text-[#526A5B] uppercase">
                Active Product Lots
              </span>
              <div className="font-space text-2xl font-bold text-[#112218]">
                {!listingsQuery.data ? '—' : activeListings.length}
              </div>
              <span className="font-mono text-[11px] text-[#15803D]">
                {listingsQuery.data ? listings.length : '—'} total listings
              </span>
            </Card>

            <Card className="space-y-1 border border-[#D7E4DC] bg-white p-4">
              <span className="block font-mono text-[10px] text-[#526A5B] uppercase">
                Active Trade Deals
              </span>
              <div className="font-space text-2xl font-bold text-[#165B33]">
                {!threadsQuery.data ? '—' : activeNegotiations.length}
              </div>
              <span className="font-mono text-[11px] text-[#104426]">
                Awaiting Counter / Acceptance
              </span>
            </Card>

            <Card className="space-y-1 border border-[#D7E4DC] bg-white p-4">
              <span className="block font-mono text-[10px] text-[#526A5B] uppercase">
                Active Dispatches
              </span>
              <div className="font-space text-2xl font-bold text-[#15803D]">
                {!ordersQuery.data ? '—' : inTransitOrders.length}
              </div>
              <span className="font-mono text-[11px] text-[#475D50]">
                Assigned &amp; In Transit
              </span>
            </Card>

            <Card className="space-y-1 border border-[#D7E4DC] bg-white p-4">
              <span className="block font-mono text-[10px] text-[#526A5B] uppercase">
                Daily Rate Edits
              </span>
              <div className="font-space text-2xl font-bold text-[#104426]">
                {allowance
                  ? `${allowance.remainingToday}/${allowance.limit}`
                  : '—'}
              </div>
              <span className="font-mono text-[11px] text-[#526A5B]">
                Remaining Today
              </span>
            </Card>
          </div>

          <Card className="shadow-earth-sm border border-[#D7E4DC] bg-white">
            <CardHeader className="border-b border-[#D7E4DC] bg-[#F0F5F2] p-5 pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Boxes className="h-5 w-5 text-[#165B33]" />
                  <CardTitle className="font-space text-base font-bold text-[#112218]">
                    Recent Inventory Lots
                  </CardTitle>
                </div>
                <Badge variant="outline" className="font-mono text-[10px]">
                  {listingsQuery.data ? listings.length : '—'} LOTS
                </Badge>
              </div>
              <CardDescription className="text-xs text-[#475D50]">
                Manage stock levels, daily asking rates, and publication status.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3 p-5">
              {!listingsQuery.data ? (
                <p className="text-sm text-muted-foreground">
                  {listingsQuery.isError ? 'Data unavailable' : 'Loading…'}
                </p>
              ) : listings.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#D7E4DC] bg-[#F6F9F7] p-4 text-center font-mono text-xs text-[#526A5B]">
                  No inventory lots yet. Add a product lot to start selling.
                </p>
              ) : (
                listings.slice(0, 4).map((lot) => (
                  <div
                    key={lot.id}
                    className="flex items-center justify-between rounded-lg border border-[#D7E4DC] bg-[#F6F9F7] p-3 font-mono text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-sans text-sm font-bold text-[#112218]">
                        {lot.title}
                      </div>
                      <div className="text-[11px] text-[#526A5B]">
                        {lot.availableQuantity} {lot.unit} •{' '}
                        {lot.originLocation}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="num-tabular font-bold text-[#112218]">
                        ₹{lot.sellerAskingPricePerUnit.toLocaleString('en-IN')}{' '}
                        / {lot.unit}
                      </div>
                      <Badge
                        variant="secondary"
                        className="text-[10px] uppercase"
                      >
                        {lot.status}
                      </Badge>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D7E4DC] bg-[#F6F9F7] p-4">
            <div className="flex items-center gap-2">
              <Boxes className="h-5 w-5 text-[#165B33]" />
              <span className="font-space text-sm font-bold text-[#112218]">
                Manage published stock, daily asking rates, and counter-offers
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="border-[#165B33] font-bold text-[#104426]"
              >
                <Link href="/listings">
                  <Edit3 className="mr-1.5 h-3.5 w-3.5" />
                  My Published Listings
                </Link>
              </Button>
              <Button
                asChild
                size="sm"
                className="bg-[#165B33] font-bold text-white hover:bg-[#104426]"
              >
                <Link href="/negotiations">Open Trade Chat &amp; Deals</Link>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
