'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import {
  Truck,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
  Eye,
  Lock,
  Package,
  Search,
  Filter,
  ArrowUpDown,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import { AggregateOrder, OrderStatus } from '@/types/order';
import { orderService } from '@/services';
import { APP_CONFIG } from '@/lib/constants';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@vt/ui/components/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { OrderCard } from '@/features/orders/components/order-card';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { isValidUuid } from '@/lib/api-client';

export default function OrdersPage() {
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const queryClient = useQueryClient();
  const businessId = isValidUuid(activeBusinessId)
    ? activeBusinessId
    : isValidUuid(user?.business?.id)
      ? (user?.business?.id ?? '')
      : '';
  const ordersKey = vendorQueryKeys.orders(user?.id ?? '', businessId);
  const ordersQuery = useQuery({
    queryKey: ordersKey,
    queryFn: () => orderService.getOrders(businessId),
    enabled: status === 'authenticated' && Boolean(user?.id && businessId),
    refetchOnMount: 'always',
  });
  const orders: AggregateOrder[] = ordersQuery.data ?? [];
  const loading = ordersQuery.isPending && ordersQuery.isFetching;
  const [filterTab, setFilterTab] = useState<
    'all' | 'active' | 'delivered' | 'issues' | 'cancelled'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<
    'newest' | 'oldest' | 'amount_desc' | 'amount_asc'
  >('newest');
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const scope = `${status}:${user?.id ?? ''}:${businessId}`;
  const lookupRevision = useRef(0);
  useEffect(() => {
    const revision = lookupRevision;
    revision.current++;
    setLookupError(null);
    setLookupLoading(false);
    return () => {
      revision.current++;
    };
  }, [scope]);

  const handleLookupOrder = async (targetRef?: string) => {
    const raw = (targetRef || lookupQuery || searchQuery).trim();
    if (!raw || status !== 'authenticated' || !user?.id || !businessId) return;
    const revision = ++lookupRevision.current;
    try {
      setLookupLoading(true);
      setLookupError(null);
      const found = await queryClient.fetchQuery({
        queryKey: vendorQueryKeys.order(user.id, businessId, raw),
        queryFn: () => orderService.getOrderById(raw),
        staleTime: 0,
      });
      if (revision !== lookupRevision.current) return;
      if (found && (found.orderId || found.orderReference)) {
        queryClient.setQueryData<AggregateOrder[]>(ordersKey, (prev = []) => {
          const exists = prev.some(
            (o) =>
              o.orderId === found.orderId ||
              o.orderReference === found.orderReference,
          );
          return exists ? prev : [found, ...prev];
        });
        setSearchQuery('');
        setLookupQuery('');
      } else {
        setLookupError(`Order "${raw}" could not be found.`);
      }
    } catch (err: any) {
      if (revision !== lookupRevision.current) return;
      setLookupError(err?.message || `No order found matching "${raw}".`);
    } finally {
      if (revision === lookupRevision.current) setLookupLoading(false);
    }
  };

  // Counts
  const activeCount = orders.filter(
    (o) =>
      o.status === 'placed' ||
      o.status === 'in_transit' ||
      o.status === 'assigned' ||
      o.status === 'ready_for_dispatch' ||
      o.status === 'delivery_pending_confirmation',
  ).length;
  const inTransitCount = orders.filter((o) => o.status === 'in_transit').length;
  const deliveredCount = orders.filter((o) => o.status === 'delivered').length;
  const issuesCount = orders.filter((o) => o.status === 'issue_raised').length;
  const cancelledCount = orders.filter((o) => o.status === 'cancelled').length;

  // Filtered and sorted list
  const filteredOrders = orders
    .filter((order) => {
      // Tab filter
      if (filterTab === 'active') {
        if (
          order.status !== 'placed' &&
          order.status !== 'in_transit' &&
          order.status !== 'assigned' &&
          order.status !== 'ready_for_dispatch' &&
          order.status !== 'delivery_pending_confirmation'
        ) {
          return false;
        }
      } else if (filterTab === 'delivered') {
        if (order.status !== 'delivered') return false;
      } else if (filterTab === 'issues') {
        if (order.status !== 'issue_raised') return false;
      } else if (filterTab === 'cancelled') {
        if (order.status !== 'cancelled') return false;
      }

      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesRef =
          order.orderReference.toLowerCase().includes(q) ||
          order.orderId.toLowerCase().includes(q);
        const matchesSupplier = order.consignments.some(
          (c) =>
            c.supplierName.toLowerCase().includes(q) ||
            c.originLocation.toLowerCase().includes(q) ||
            c.destinationLocation.toLowerCase().includes(q) ||
            c.items.some((i) => i.productTitle.toLowerCase().includes(q)),
        );
        if (!matchesRef && !matchesSupplier) return false;
      }

      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'newest') {
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
      if (sortBy === 'oldest') {
        return (
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
      }
      if (sortBy === 'amount_desc') {
        return b.aggregateOrderTotal - a.aggregateOrderTotal;
      }
      if (sortBy === 'amount_asc') {
        return a.aggregateOrderTotal - b.aggregateOrderTotal;
      }
      return 0;
    });

  return (
    <div className="container mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Breadcrumb Navigation */}
      <div className="space-y-2">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 font-mono text-xs text-[#526A5B]"
        >
          <Link href="/" className="transition-colors hover:text-[#104426]">
            Dashboard
          </Link>
          <span>/</span>
          <span className="font-bold text-[#112218]">
            Orders &amp; Tracking
          </span>
        </nav>

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-space flex items-center gap-2.5 text-2xl font-bold tracking-tight text-[#112218] sm:text-3xl">
              <Truck className="h-7 w-7 text-[#165B33]" />
              Wholesale Orders &amp; Transport
            </h1>
            <p className="mt-1 font-sans text-sm text-[#475D50]">
              Track multi-consignment wholesale procurements, vehicle telemetry,
              and simulated escrow payment records.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Badge
              variant="demo"
              className="px-2.5 py-1 font-mono text-xs font-bold"
            >
              {APP_CONFIG.simulatedPaymentDisclaimer}
            </Badge>
            <Button
              asChild
              className="shadow-stamp h-9 font-mono text-xs font-bold"
            >
              <Link href="/catalogue">+ New Wholesale Order</Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Unregistered Business Prompt (Option A) */}
      {!user?.business && (
        <div className="flex flex-col items-start justify-between gap-4 rounded-lg border border-[#165B33] bg-[#F6F9F7] p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3 sm:items-center">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#165B33] sm:mt-0" />
            <div>
              <p className="font-space text-sm font-bold text-[#112218]">
                Business Registration Recommended
              </p>
              <p className="text-xs text-[#475D50]">
                You are signed in as{' '}
                <span className="font-mono font-bold">{user?.email}</span>. Link
                your registered business to manage corporate procurement and
                trade credit.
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

      {/* Metrics Row */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="shadow-earth-sm space-y-1 rounded-lg border border-[#D7E4DC] bg-white p-4 font-mono">
          <span className="block text-[10px] text-[#526A5B] uppercase">
            Total Orders
          </span>
          <div className="font-space num-tabular text-2xl font-bold text-[#112218]">
            {orders.length}
          </div>
          <span className="text-[11px] text-[#475D50]">
            Aggregate Procurements
          </span>
        </div>

        <div className="shadow-earth-sm space-y-1 rounded-lg border border-[#D7E4DC] bg-white p-4 font-mono">
          <span className="block text-[10px] text-[#526A5B] uppercase">
            In Transit Corridors
          </span>
          <div className="font-space num-tabular text-2xl font-bold text-[#165B33]">
            {inTransitCount}
          </div>
          <span className="flex items-center gap-1 text-[11px] font-bold text-[#15803D]">
            <Truck className="h-3 w-3" /> Live GPS Relayed
          </span>
        </div>

        <div className="shadow-earth-sm space-y-1 rounded-lg border border-[#D7E4DC] bg-white p-4 font-mono">
          <span className="block text-[10px] text-[#526A5B] uppercase">
            Delivered &amp; Settled
          </span>
          <div className="font-space num-tabular text-2xl font-bold text-[#15803D]">
            {deliveredCount}
          </div>
          <span className="text-[11px] text-[#526A5B]">
            Verified at APMC Mandi
          </span>
        </div>

        <div className="shadow-earth-sm space-y-1 rounded-lg border border-[#D7E4DC] bg-white p-4 font-mono">
          <span className="block text-[10px] text-[#526A5B] uppercase">
            Inspection Discrepancies
          </span>
          <div className="font-space num-tabular text-2xl font-bold text-[#104426]">
            {issuesCount}
          </div>
          <span className="text-[11px] text-[#526A5B]">Under Mandi Review</span>
        </div>
      </div>

      {/* Filter Tabs & Controls */}
      <div className="space-y-4">
        {/* Horizontal Status Pills */}
        <div className="flex gap-2 overflow-x-auto border-b-2 border-[#D7E4DC] pb-1">
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            className={`flex items-center gap-1.5 border-b-2 px-3 pb-2.5 font-mono text-xs font-bold whitespace-nowrap transition-all ${
              filterTab === 'all'
                ? 'border-[#165B33] text-[#165B33]'
                : 'border-transparent text-[#526A5B] hover:text-[#112218]'
            }`}
          >
            All Orders ({orders.length})
          </button>

          <button
            type="button"
            onClick={() => setFilterTab('active')}
            className={`flex items-center gap-1.5 border-b-2 px-3 pb-2.5 font-mono text-xs font-bold whitespace-nowrap transition-all ${
              filterTab === 'active'
                ? 'border-[#165B33] text-[#165B33]'
                : 'border-transparent text-[#526A5B] hover:text-[#112218]'
            }`}
          >
            Active &amp; In-Transit ({activeCount})
          </button>

          <button
            type="button"
            onClick={() => setFilterTab('delivered')}
            className={`flex items-center gap-1.5 border-b-2 px-3 pb-2.5 font-mono text-xs font-bold whitespace-nowrap transition-all ${
              filterTab === 'delivered'
                ? 'border-[#165B33] text-[#165B33]'
                : 'border-transparent text-[#526A5B] hover:text-[#112218]'
            }`}
          >
            Delivered &amp; Fulfilled ({deliveredCount})
          </button>

          <button
            type="button"
            onClick={() => setFilterTab('issues')}
            className={`flex items-center gap-1.5 border-b-2 px-3 pb-2.5 font-mono text-xs font-bold whitespace-nowrap transition-all ${
              filterTab === 'issues'
                ? 'border-[#165B33] text-[#165B33]'
                : 'border-transparent text-[#526A5B] hover:text-[#112218]'
            }`}
          >
            Issues / Disputes ({issuesCount})
          </button>

          {cancelledCount > 0 && (
            <button
              type="button"
              onClick={() => setFilterTab('cancelled')}
              className={`flex items-center gap-1.5 border-b-2 px-3 pb-2.5 font-mono text-xs font-bold whitespace-nowrap transition-all ${
                filterTab === 'cancelled'
                  ? 'border-[#165B33] text-[#165B33]'
                  : 'border-transparent text-[#526A5B] hover:text-[#112218]'
              }`}
            >
              Cancelled ({cancelledCount})
            </button>
          )}
        </div>

        {/* Search & Sort Bar */}
        <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
          <div className="relative flex flex-1 items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#526A5B]" />
              <Input
                type="text"
                placeholder="Search by order ref (e.g. ORD-EB040438-164), commodity, mandi, or supplier name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.trim()) {
                    handleLookupOrder(searchQuery.trim());
                  }
                }}
                className="h-9 w-full border border-[#D7E4DC] bg-white pl-9 font-mono text-xs"
              />
            </div>
            {searchQuery.trim() && (
              <Button
                size="sm"
                onClick={() => handleLookupOrder(searchQuery.trim())}
                disabled={lookupLoading}
                className="h-9 shrink-0 bg-[#165B33] font-mono text-xs font-bold text-white hover:bg-[#104426]"
              >
                {lookupLoading ? 'Looking up...' : 'Find by Ref'}
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 font-mono text-xs whitespace-nowrap text-[#526A5B]">
              <ArrowUpDown className="h-3.5 w-3.5" /> Sort:
            </span>
            <Select value={sortBy} onValueChange={(val: any) => setSortBy(val)}>
              <SelectTrigger className="h-9 w-[180px] border border-[#D7E4DC] bg-white font-mono text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest Placed</SelectItem>
                <SelectItem value="oldest">Oldest Placed</SelectItem>
                <SelectItem value="amount_desc">
                  Order Value (High ➔ Low)
                </SelectItem>
                <SelectItem value="amount_asc">
                  Order Value (Low ➔ High)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Orders List */}
      {ordersQuery.isError && (
        <div
          role="alert"
          className="rounded-lg border border-[#165B33] bg-[#F6F9F7] p-4 text-sm text-[#104426]"
        >
          <p className="font-bold">Orders could not be loaded.</p>
          <p>{ordersQuery.error.message}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => void ordersQuery.refetch()}
          >
            Retry loading orders
          </Button>
        </div>
      )}
      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : ordersQuery.isError ? null : filteredOrders.length === 0 ? (
        <div className="space-y-5 py-8">
          <EmptyState
            icon={Package}
            title={
              searchQuery
                ? 'No Matching Orders in Local View'
                : 'No Orders in this View'
            }
            description={
              searchQuery
                ? `No orders matching "${searchQuery}" in current tab. Use "Find by Ref" to query the server directly.`
                : 'Explore wholesale commodities in the catalogue or import an active order reference below.'
            }
            action={
              searchQuery ? (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setSearchQuery('')}
                    className="border-[#D7E4DC] font-mono text-xs"
                  >
                    Clear Search
                  </Button>
                  <Button
                    onClick={() => handleLookupOrder(searchQuery.trim())}
                    disabled={lookupLoading}
                    className="bg-[#165B33] font-mono text-xs font-bold text-white hover:bg-[#104426]"
                  >
                    {lookupLoading
                      ? 'Searching...'
                      : `Search Server for "${searchQuery.trim()}"`}
                  </Button>
                </div>
              ) : (
                <Button asChild className="shadow-stamp font-bold">
                  <Link href="/catalogue">Browse Wholesale Catalogue</Link>
                </Button>
              )
            }
          />

          {/* Quick Track / Direct Lookup Card */}
          <div className="shadow-earth-sm mx-auto max-w-md space-y-3 rounded-lg border border-[#D7E4DC] bg-white p-4 font-mono">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#112218]">
                <Search className="h-3.5 w-3.5 text-[#165B33]" /> Track Order by
                Reference
              </span>
              <span className="text-[10px] text-[#526A5B]">
                Direct Public Ref
              </span>
            </div>
            <p className="font-sans text-[11px] text-[#475D50]">
              Enter an order reference (e.g.{' '}
              <span className="font-mono font-bold text-[#165B33]">
                ORD-EB040438-164
              </span>
              ) or UUID to import and view here.
            </p>
            <div className="flex items-center gap-2">
              <Input
                type="text"
                placeholder="e.g. ORD-EB040438-164"
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && lookupQuery.trim()) {
                    handleLookupOrder(lookupQuery.trim());
                  }
                }}
                className="h-8 flex-1 border border-[#D7E4DC] bg-white font-mono text-xs"
              />
              <Button
                size="sm"
                onClick={() => handleLookupOrder(lookupQuery.trim())}
                disabled={lookupLoading || !lookupQuery.trim()}
                className="h-8 shrink-0 bg-[#165B33] font-mono text-xs font-bold text-white hover:bg-[#104426]"
              >
                {lookupLoading ? 'Finding...' : 'Find & Track'}
              </Button>
            </div>
            {lookupError && (
              <p className="font-mono text-[11px] text-[#104426]">
                {lookupError}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => (
            <OrderCard
              key={order.orderId}
              order={order}
              businessId={businessId}
              onOrderUpdated={() => {
                void ordersQuery.refetch();
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
