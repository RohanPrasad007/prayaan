'use client';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Search, RefreshCw, Package } from 'lucide-react';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { orderService } from '@/services';
import type { AggregateOrder } from '@/types/order';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@vt/ui/components/skeleton';
import { isValidUuid } from '@/lib/api-client';
import { OrderCard } from '@/features/orders/components/order-card';
import {
  defaultOrdersView,
  filterOrders,
  orderNextAction,
  ordersReturnTo,
  ownsOrderRole,
  parseOrdersView,
  type OrdersRole,
  type OrdersView,
} from '@/features/orders/orders-list';

export default function OrdersPage() {
  const vt = useWorkflowMessages();

  const { user, status } = useAuth();
  const {
    activeBusinessId,
    activeWorkspace,
    hasCapability,
    setActiveWorkspace,
  } = useWorkspace();
  const businessId = isValidUuid(activeBusinessId)
    ? activeBusinessId
    : isValidUuid(user?.business?.id)
      ? user!.business!.id
      : '';
  const mode: OrdersRole = activeWorkspace === 'SELLER' ? 'SELLER' : 'BUYER';
  if (status !== 'authenticated' || !user?.id || !businessId)
    return (
      <div className="space-y-3 p-6">
        <p>{vt('m82245e58b4ff')}</p>
        <Link href="/profile" className="text-[#165B33] underline">
          {vt('m7234213a42c2')}{' '}
        </Link>
      </div>
    );
  const name =
    user.businesses?.find((b) => b.id === businessId)?.name ||
    (user.business?.id === businessId ? user.business.name : '') ||
    'Selected business';
  return (
    <div className="container mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <nav
        aria-label={vt('m2bd873d6c734')}
        className="flex gap-2 text-xs text-[#526A5B]"
      >
        <Link href="/dashboard">{vt('m67b696468610')}</Link>
        <span>/</span>
        <span>{vt('mb7e8acdd522e')}</span>
      </nav>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#112218]">
            {vt('mb7e8acdd522e')}{' '}
          </h1>
          <p className="mt-2 text-sm break-words text-[#526A5B]">
            {mode === 'BUYER' ? vt('me87c8e7d446e') : vt('m05e9f7818f00')} ·{' '}
            {name}
          </p>
        </div>
        <div
          role="group"
          aria-label={vt('m2e85c77c1392')}
          className="flex rounded-lg border border-[#D7E4DC] bg-white p-1"
        >
          {(['BUYER', 'SELLER'] as const)
            .filter((role) => hasCapability?.(role) ?? role === mode)
            .map((role) => (
              <Button
                key={role}
                type="button"
                variant={mode === role ? 'default' : 'ghost'}
                className="h-11"
                aria-pressed={mode === role}
                onClick={() => setActiveWorkspace(role)}
              >
                {role === 'BUYER' ? vt('me87c8e7d446e') : vt('m05e9f7818f00')}
              </Button>
            ))}
        </div>
      </header>
      <OrdersWorkspace
        key={`${user.id}:${businessId}:${mode}`}
        viewer={user.id}
        businessId={businessId}
        mode={mode}
      />
    </div>
  );
}
function OrdersWorkspace({
  viewer,
  businessId,
  mode,
}: {
  viewer: string;
  businessId: string;
  mode: OrdersRole;
}) {
  const vt = useWorkflowMessages();
  const params = useSearchParams();
  const client = useQueryClient();
  const [view, setView] = useState<OrdersView>(() =>
    parseOrdersView(
      new URLSearchParams(params?.toString() ?? ''),
      businessId,
      mode,
    ),
  );
  const returnTo = ordersReturnTo(view, businessId, mode);
  useEffect(() => {
    if (window.location.pathname + window.location.search !== returnTo)
      window.history.replaceState(window.history.state, '', returnTo);
  }, [returnTo]);
  useEffect(() => {
    const back = () =>
      setView(
        parseOrdersView(
          new URLSearchParams(window.location.search),
          businessId,
          mode,
        ),
      );
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, [businessId, mode]);
  const query = useQuery({
    queryKey: [
      ...vendorQueryKeys.orders(viewer, businessId),
      'list',
      mode,
      view.page,
    ],
    queryFn: () =>
      orderService.getDashboardOrders(businessId, mode, { page: view.page }),
    refetchOnMount: 'always',
    retry: false,
  });
  useEffect(() => {
    if (query.data && query.data.page !== view.page)
      setView((v) => ({ ...v, page: query.data.page }));
  }, [query.data, view.page]);
  const orders = (query.data?.orders ?? []).filter((order) =>
    ownsOrderRole(order, businessId, mode),
  );
  const filtered = filterOrders(orders, view, businessId);
  const [reference, setReference] = useState(''),
    [lookupBusy, setLookupBusy] = useState(false),
    [lookupError, setLookupError] = useState(''),
    [found, setFound] = useState<AggregateOrder>();
  const alive = useRef(true),
    lookupLock = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const lookup = async () => {
    const raw = reference.trim();
    if (!raw || lookupLock.current) return;
    lookupLock.current = true;
    setLookupBusy(true);
    setLookupError('');
    setFound(undefined);
    const validate = (
      result: AggregateOrder | null | undefined,
    ): AggregateOrder => {
      const wanted = raw.toLowerCase();
      if (
        !result ||
        !ownsOrderRole(result, businessId, mode) ||
        (result.orderId?.toLowerCase() !== wanted &&
          result.orderReference?.toLowerCase() !== wanted)
      )
        throw Error(
          'No order found in this business’s current Buying/Selling view.',
        );
      return result!;
    };
    try {
      const result = await client.fetchQuery({
        queryKey: vendorQueryKeys.order(viewer, businessId, raw),
        queryFn: async () =>
          validate(await orderService.getOrderById(raw, businessId)),
        staleTime: 0,
        retry: false,
      });
      if (!alive.current) return;
      setFound(validate(result));
    } catch (reason) {
      if (alive.current)
        setLookupError(
          reason instanceof Error
            ? reason.message
            : 'Order lookup failed. Try again.',
        );
    } finally {
      lookupLock.current = false;
      if (alive.current) setLookupBusy(false);
    }
  };
  const counts = {
    all: orders.length,
    active: orders.filter((o) =>
      [
        'placed',
        'confirmed',
        'assigned',
        'ready_for_dispatch',
        'in_transit',
        'delivery_pending_confirmation',
      ].includes(o.status),
    ).length,
    delivered: orders.filter((o) => o.status === 'delivered').length,
    issues: orders.filter((o) => o.status === 'issue_raised').length,
    cancelled: orders.filter((o) => o.status === 'cancelled').length,
  };
  const cargoCount = orders.reduce(
    (sum, o) =>
      sum +
      o.consignments.filter(
        (c) => mode === 'BUYER' || c.supplierId === businessId,
      ).length,
    0,
  );
  const filteredView = Boolean(view.q || view.status !== 'all');
  const detailsHref = (id: string) =>
    `/orders/${encodeURIComponent(id)}?returnTo=${encodeURIComponent(returnTo)}`;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 text-sm text-[#526A5B]">
          {query.data
            ? vt('m617e10a7b5e1', {
                v0: orders.length,
                v1: orders.length === 1 ? 'order' : 'orders',
                v2: orders.filter(
                  (o) => orderNextAction(o, businessId).actionable,
                ).length,
                v3: cargoCount,
                v4: cargoCount === 1 ? 'consignment' : 'consignments',
              })
            : query.isError
              ? vt('m4a58e13ae458')
              : vt('mf8eb77b8e7a0')}
        </p>
        <div className="flex shrink-0 gap-2">
          {mode === 'BUYER' && (
            <Button
              asChild
              variant="outline"
              className="hidden h-11 sm:inline-flex"
            >
              <Link href="/catalogue">{vt('m485225c746e3')}</Link>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            className="h-11 w-11 px-0 sm:w-auto sm:px-4"
            aria-label={vt('m75cf35f12c9a')}
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <RefreshCw
              aria-hidden
              className={`mr-1 h-4 w-4 ${query.isFetching ? 'animate-spin' : ''}`}
            />
            <span className="hidden sm:inline">
              {query.isFetching ? vt('m1c0def7be060') : vt('m75cf35f12c9a')}
            </span>
          </Button>
        </div>
      </div>
      <section
        aria-label={vt('m7e74a045d45e')}
        className="space-y-4 rounded-xl border border-[#D7E4DC] bg-white p-4"
      >
        <div
          role="group"
          aria-label={vt('m5e1495103435')}
          className="hidden flex-wrap gap-2 sm:flex"
        >
          {(['all', 'active', 'delivered', 'issues', 'cancelled'] as const).map(
            (status) => (
              <Button
                key={status}
                variant={view.status === status ? 'default' : 'ghost'}
                type="button"
                className="min-h-11"
                aria-pressed={view.status === status}
                onClick={() => setView((v) => ({ ...v, status }))}
              >
                {
                  {
                    all: 'All',
                    active: 'Active',
                    delivered: 'Delivered',
                    issues: 'Issues',
                    cancelled: 'Cancelled',
                  }[status]
                }{' '}
                {query.data ? `(${counts[status]})` : ''}
              </Button>
            ),
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_230px]">
          <label className="grid min-w-0 gap-1.5 text-sm">
            <span>{vt('md98afd6dabdc')}</span>
            <div className="relative">
              <Search
                aria-hidden
                className="absolute top-3.5 left-3 h-4 w-4 text-[#526A5B]"
              />
              <Input
                className="h-11 pl-9"
                placeholder={vt('m626dad29d0b0')}
                value={view.q}
                maxLength={160}
                onChange={(event) =>
                  setView((v) => ({ ...v, q: event.target.value }))
                }
              />
            </div>
          </label>
          <label className="hidden gap-1.5 text-sm sm:grid">
            <span>{vt('mb7eea6be6fec')}</span>
            <select
              value={view.sort}
              className="h-11 min-w-0 rounded-lg border border-[#D7E4DC] bg-white px-3 text-sm"
              onChange={(event) =>
                setView((v) => ({
                  ...v,
                  sort: event.target.value as OrdersView['sort'],
                }))
              }
            >
              <option value="actionable">{vt('mc151ab2cd159')}</option>
              <option value="newest">{vt('mffb6f5764bdd')}</option>
              <option value="oldest">{vt('m6e2ebdab3c02')}</option>
              <option value="amount_desc">{vt('ma36dc2efebaa')}</option>
              <option value="amount_asc">{vt('m305515385d85')}</option>
            </select>
          </label>
        </div>
        <details className="text-sm sm:hidden">
          <summary className="cursor-pointer py-3 font-medium text-[#165B33]">
            {vt('m06c934bbf25c')}{' '}
            {view.status === 'all' ? vt('me655c2be4fa3') : view.status}
          </summary>
          <div className="mt-2 grid gap-3">
            <label className="grid gap-1.5">
              <span>{vt('m5e1495103435')}</span>
              <select
                className="h-11 min-w-0 rounded-lg border border-[#D7E4DC] bg-white px-3"
                value={view.status}
                onChange={(event) =>
                  setView((v) => ({
                    ...v,
                    status: event.target.value as OrdersView['status'],
                  }))
                }
              >
                {(
                  ['all', 'active', 'delivered', 'issues', 'cancelled'] as const
                ).map((status) => (
                  <option key={status} value={status}>
                    {
                      {
                        all: 'All',
                        active: 'Active',
                        delivered: 'Delivered',
                        issues: 'Issues',
                        cancelled: 'Cancelled',
                      }[status]
                    }{' '}
                    ({counts[status]})
                  </option>
                ))}
              </select>
            </label>{' '}
            <label className="grid gap-1.5 text-sm">
              <span>{vt('mb7eea6be6fec')}</span>
              <select
                value={view.sort}
                className="h-11 min-w-0 rounded-lg border border-[#D7E4DC] bg-white px-3 text-sm"
                onChange={(event) =>
                  setView((v) => ({
                    ...v,
                    sort: event.target.value as OrdersView['sort'],
                  }))
                }
              >
                <option value="actionable">{vt('mc151ab2cd159')}</option>
                <option value="newest">{vt('mffb6f5764bdd')}</option>
                <option value="oldest">{vt('m6e2ebdab3c02')}</option>
                <option value="amount_desc">{vt('ma36dc2efebaa')}</option>
                <option value="amount_asc">{vt('m305515385d85')}</option>
              </select>
            </label>
            <p className="text-xs text-[#526A5B]">{vt('mc8d5b4d87d93')} </p>
          </div>
        </details>
        <p className="hidden text-xs text-[#526A5B] sm:block">
          {vt('m48b49c22381b')}{' '}
        </p>
      </section>
      {query.isError && (
        <div
          role="alert"
          className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <p>
            {vt('mbe3af6c602e4')} {query.error.message}
          </p>
          {query.data && <p>{vt('m457dbf771bf3')} </p>}
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => void query.refetch()}
          >
            {vt('m71dcd00855c4')}
          </Button>
        </div>
      )}
      {query.data?.unavailableCount ? (
        <section
          aria-label={vt('m5934c0b6adac')}
          className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <p role="status">
            {query.data.unavailableCount} {vt('mdd49de60c83e')}{' '}
          </p>
          <ul className="flex flex-wrap gap-3">
            {query.data.unavailableOrders.map((row) => (
              <li key={row.id}>
                <Link
                  className="inline-flex min-h-11 items-center break-all underline"
                  href={detailsHref(row.id)}
                >
                  {vt('med077f3d8125')} {row.reference}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {query.isPending ? (
        <div
          role="status"
          aria-label={vt('m3eaa6b36b0b6')}
          className="space-y-3"
        >
          <Skeleton className="h-52" />
          <Skeleton className="h-52" />
        </div>
      ) : query.data && filtered.length ? (
        <section aria-label={vt('m88f77b113c3d')} className="space-y-4">
          <p role="status" className="text-sm text-[#526A5B]">
            {filtered.length} {vt('me0705e68b046')}{' '}
            {filtered.length === 1 ? vt('m3eeb7e96e59c') : vt('m1c168adb00d2')}{' '}
            {vt('m80078650c6d0')} {query.data.page}
          </p>
          {filtered.map((order) => (
            <OrderCard
              key={order.orderId}
              order={order}
              businessId={businessId}
              returnTo={returnTo}
            />
          ))}
        </section>
      ) : query.data ? (
        <div className="space-y-3 rounded-xl border border-[#D7E4DC] bg-white p-8 text-center">
          <Package aria-hidden className="mx-auto h-8 w-8 text-[#526A5B]" />
          <h2 className="text-xl font-semibold">
            {query.data.unavailableCount && orders.length === 0
              ? vt('m0a6c17e3a280')
              : query.data.totalCount === 0
                ? vt('m104b6eb41be3')
                : filteredView
                  ? vt('m5b092c6ac5c1')
                  : vt('mdc3ccad43e3a')}
          </h2>
          <p className="text-sm text-[#526A5B]">
            {query.data.totalCount === 0
              ? mode === 'BUYER'
                ? vt('m822fce8a816d')
                : vt('mdbfc0e62467b')
              : vt('m10e34a12e38e')}
          </p>
          {filteredView && (
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => setView((v) => ({ ...v, q: '', status: 'all' }))}
            >
              {vt('m7179ea0035fc')}{' '}
            </Button>
          )}
        </div>
      ) : null}
      {query.data && query.data.totalCount > 15 && (
        <nav
          aria-label={vt('mcb5eebad367d')}
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-[#526A5B]">
            {vt('m0a30a815d67d')} {query.data.page} {vt('m28391d3bc64e')}{' '}
            {Math.ceil(query.data.totalCount / 15)} · {query.data.totalCount}{' '}
            {vt('m32d29a622e6e')}{' '}
            {query.data.limitReached ? vt('mcc5adf144297') : ''}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={query.isFetching || query.data.page <= 1}
              onClick={() => setView((v) => ({ ...v, page: v.page - 1 }))}
            >
              {vt('m1208ec01f223')}{' '}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={query.isFetching || !query.data.hasMore}
              onClick={() => setView((v) => ({ ...v, page: v.page + 1 }))}
            >
              {vt('mc08ac736a5e2')}{' '}
            </Button>
          </div>
        </nav>
      )}
      <section
        aria-labelledby="order-lookup"
        className="space-y-3 rounded-xl border border-[#D7E4DC] bg-white p-4"
      >
        <h2 id="order-lookup" className="font-semibold">
          {vt('m9e021a09103d')}{' '}
        </h2>
        <p className="text-sm text-[#526A5B]">{vt('m8590169b43c6')} </p>
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            void lookup();
          }}
        >
          <label className="min-w-0 flex-1">
            <span className="sr-only">{vt('m30d267a9ffa2')}</span>
            <Input
              placeholder={vt('m30d267a9ffa2')}
              value={reference}
              maxLength={128}
              disabled={lookupBusy}
              onChange={(event) => setReference(event.target.value)}
            />
          </label>
          <Button
            type="submit"
            className="h-11"
            disabled={lookupBusy || !reference.trim()}
          >
            {lookupBusy ? vt('m4115f461d951') : vt('m4e4119887045')}
          </Button>
        </form>
        {lookupError && (
          <p role="alert" className="text-sm text-red-700">
            {lookupError}
          </p>
        )}
        {found && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p role="status" className="text-sm text-[#526A5B]">
                {vt('ma338844a37f9')} {found.orderReference}
              </p>
              <Button
                type="button"
                variant="ghost"
                className="h-11"
                onClick={() => setFound(undefined)}
              >
                {vt('m206f173f87e3')}{' '}
              </Button>
            </div>
            <OrderCard
              order={found}
              businessId={businessId}
              returnTo={returnTo}
            />
          </div>
        )}
      </section>
    </div>
  );
}
