'use client';

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  MessageSquare,
  Package,
  RefreshCw,
  Truck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useAuth } from '@/features/auth/auth-context';
import { isValidUuid } from '@/lib/api-client';
import { orderService, listingService, negotiationService } from '@/services';
import { vendorQueryKeys } from '@/features/query/keys';
import { formatPaymentMinor } from '@/features/orders/payment-summary';
import { EditListingDialog } from '@/features/listings/components/edit-listing-dialog';
import {
  activeThreads,
  cargoStage,
  orderActions,
  goodsValueMinor,
  recent,
  scopedCargo,
  scopedOrders,
  stageLabels,
  threadAction,
} from './dashboard-model';
import {
  useWorkflowLocale,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

export function WorkspaceDashboard() {
  const workflowText = useWorkflowPresentation();

  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

  const router = useRouter();
  const { user, status } = useAuth();
  const {
    currentUser,
    activeWorkspace: mode,
    setActiveWorkspace,
    activeBusinessId,
    hasCapability,
  } = useWorkspace();
  const businessId =
    activeBusinessId && isValidUuid(activeBusinessId)
      ? activeBusinessId
      : user?.business?.id && isValidUuid(user.business.id)
        ? user.business.id
        : '';
  const canBuy = hasCapability('BUYER'),
    canSell = hasCapability('SELLER');
  useEffect(() => {
    if (status === 'authenticated' && !businessId)
      router.replace('/onboarding');
  }, [status, businessId, router]);
  const enabled =
    status === 'authenticated' &&
    !!user?.id &&
    !!businessId &&
    (mode === 'BUYER' ? canBuy : canSell);
  const ordersQuery = useQuery({
    queryKey: [
      ...vendorQueryKeys.orders(user?.id ?? '', businessId),
      'dashboard',
      mode,
    ],
    queryFn: () => orderService.getDashboardOrders(businessId, mode),
    enabled,
  });
  const listingsQuery = useQuery({
    queryKey: vendorQueryKeys.listings(user?.id ?? '', businessId),
    queryFn: () => listingService.getMyListings(businessId),
    enabled: enabled && mode === 'SELLER',
  });
  const allowanceQuery = useQuery({
    queryKey: vendorQueryKeys.priceEditAllowance(user?.id ?? '', businessId),
    queryFn: () => listingService.getPriceEditAllowance(businessId),
    enabled: enabled && mode === 'SELLER',
  });
  const threadsQuery = useQuery({
    queryKey: vendorQueryKeys.tradeSummary(user?.id ?? '', businessId),
    queryFn: () => negotiationService.getNegotiations(businessId),
    enabled,
  });
  if (!enabled)
    return (
      <p role="status" className="p-6 text-sm text-muted-foreground">
        {status === 'loading' ? vt('m86ffadbbcc8f') : vt('m3ceb165c2146')}
      </p>
    );

  const orders = scopedOrders(ordersQuery.data?.orders ?? [], businessId, mode);
  const cargo = orders
    .filter((order) => order.status !== 'cancelled')
    .flatMap((order) => scopedCargo(order, businessId, mode));
  const threads = activeThreads(threadsQuery.data ?? [], businessId, mode);
  const listings = recent(
    (listingsQuery.data ?? []).filter((lot) => lot.sellerId === businessId),
    (lot) => lot.createdAt,
    (lot) => lot.id,
  );
  const freshOrders = ordersQuery.isSuccess && !ordersQuery.isFetching;
  const freshThreads = threadsQuery.isSuccess && !threadsQuery.isFetching;
  const actions = [
    ...(freshOrders
      ? orders.flatMap((order) => orderActions(order, businessId, mode))
      : []),
    ...(freshThreads
      ? threads
          .map((thread) => threadAction(thread, businessId))
          .filter((action) => action !== null)
      : []),
  ].sort((a, b) => a.priority - b.priority);
  const unavailableOrders = ordersQuery.data?.unavailableCount ?? 0;
  const completeActions =
    freshOrders && freshThreads && unavailableOrders === 0;
  const ordersAvailable =
    ordersQuery.data !== undefined &&
    !ordersQuery.isError &&
    unavailableOrders === 0;
  const threadsAvailable =
    threadsQuery.data !== undefined && !threadsQuery.isError;
  const listingsAvailable =
    listingsQuery.data !== undefined && !listingsQuery.isError;
  const goods = goodsValueMinor(orders, businessId, mode);
  const activeOrders = orders.filter(
    (order) => !['delivered', 'cancelled'].includes(order.status),
  );
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-medium break-words text-muted-foreground">
            {user?.business?.name ||
              user?.businessName ||
              currentUser.companyName}
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            {mode === 'BUYER' ? vt('m2fcddb529c92') : vt('m8966a8aa24cd')}
          </h1>
          <p className="text-sm text-muted-foreground">
            {mode === 'BUYER' ? vt('m055ef0186eb6') : vt('m8af48b1fdf6b')}
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-3 sm:items-end">
          {canBuy && canSell && (
            <div
              aria-label={vt('m87bb59ba2f92')}
              className="inline-flex rounded-xl border bg-muted p-1"
            >
              {(['BUYER', 'SELLER'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={mode === tab}
                  onClick={() => setActiveWorkspace(tab)}
                  className={`min-h-11 rounded-lg px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary ${mode === tab ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-card'}`}
                >
                  {tab === 'BUYER' ? vt('me87c8e7d446e') : vt('m05e9f7818f00')}
                </button>
              ))}
            </div>
          )}
          <Button asChild size="lg">
            <Link href={mode === 'BUYER' ? '/catalogue' : '/listings'}>
              {mode === 'BUYER' ? vt('m485225c746e3') : vt('m95a52dbf1d63')}
              <ArrowUpRight aria-hidden="true" className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </header>

      <section
        aria-labelledby="next-actions-heading"
        className="overflow-hidden rounded-2xl border border-primary/20 bg-card shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-accent/30 p-5">
          <div>
            <h2 id="next-actions-heading" className="text-xl font-semibold">
              {vt('m9e59007ebc9b')}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {vt('m88ad5a55e435')}
            </p>
          </div>
          <span className="rounded-full border bg-card px-3 py-1 text-sm text-primary">
            {completeActions
              ? vt('mbcddeee631ad', { v0: actions.length })
              : vt('m28eac0862044')}
          </span>
        </div>
        <div className="space-y-3 p-5">
          {(!freshOrders || !freshThreads || unavailableOrders > 0) && (
            <p role="status" className="text-sm text-muted-foreground">
              {ordersQuery.isError ||
              threadsQuery.isError ||
              unavailableOrders > 0
                ? vt('mdc51c826276d')
                : vt('mbb8fd6cb2bb1')}
            </p>
          )}
          {actions.slice(0, 6).map((action) => (
            <Link
              key={action.id}
              href={action.href}
              className="group flex min-h-16 flex-col items-start justify-between gap-3 rounded-xl border p-4 transition-colors hover:border-primary hover:bg-accent/20 focus-visible:outline-2 focus-visible:outline-primary sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{action.title}</p>
                <p className="mt-1 text-sm break-words text-muted-foreground">
                  {action.detail}
                </p>
              </div>
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
                {workflowText(action.label)}
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </span>
            </Link>
          ))}
          {completeActions && actions.length === 0 && (
            <div className="flex items-start gap-3 rounded-xl bg-muted/30 p-4">
              <CheckCircle2
                aria-hidden="true"
                className="mt-0.5 h-5 w-5 shrink-0 text-primary"
              />
              <div>
                <p className="font-semibold">{vt('m89abdecb9cae')}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {vt('m97289143e04d')}{' '}
                  {mode === 'BUYER' ? vt('m7048dc8aa766') : vt('m0fc4dfc4feb3')}
                  .
                </p>
              </div>
            </div>
          )}
          {actions.length > 6 && (
            <p className="text-sm text-muted-foreground">
              {vt('mc8f68389bb0d')} {actions.length} {vt('m27d6cd811f49')}
            </p>
          )}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric
          label={vt('m6db3e14682d7')}
          value={ordersAvailable ? activeOrders.length : '—'}
          detail={vt('mcd27c575ceda')}
        />
        <Metric
          label={vt('mc313fac181ee')}
          value={
            ordersAvailable
              ? cargo.filter((c) => cargoStage(c) === 'awaiting').length
              : '—'
          }
          detail={vt('ma8e1f5fe812c')}
        />
        <Metric
          label={vt('m72055ddc7257')}
          value={
            ordersAvailable
              ? cargo.filter((c) => cargoStage(c) === 'moving').length
              : '—'
          }
          detail={vt('mc9e6e441f065')}
        />
        <Metric
          label={vt('mf93298c2be57')}
          value={threadsAvailable ? threads.length : '—'}
          detail={vt('m7445581a4f9f')}
        />
      </div>
      <p className="text-xs text-muted-foreground">{vt('me9e16ee0ebfd')}</p>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <Panel
          title={mode === 'BUYER' ? vt('m22a2459e687c') : vt('mf95374660c38')}
          icon={<Truck aria-hidden="true" className="h-5 w-5" />}
          href="/orders"
          link={vt('mba522581a125')}
          className="lg:col-span-2"
        >
          <DataNotice query={ordersQuery} label={vt('m1c168adb00d2')} />
          <p className="text-xs text-muted-foreground">{vt('m6bcf3270c795')}</p>
          {unavailableOrders > 0 && (
            <div
              role="alert"
              className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"
            >
              {unavailableOrders} {vt('m1a98a029ff27')}{' '}
              <button
                type="button"
                className="min-h-11 font-semibold underline"
                onClick={() => void ordersQuery.refetch()}
              >
                {vt('m11dada7e1dd3')}
              </button>
            </div>
          )}
          {ordersQuery.data !== undefined &&
            (orders.length ? (
              <div className="divide-y">
                {orders.slice(0, 5).map((order) => {
                  const consignments = scopedCargo(order, businessId, mode);
                  return (
                    <article
                      key={order.orderId}
                      className="space-y-3 py-4 first:pt-0 last:pb-0"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-semibold break-words">
                          {order.orderReference}
                        </h3>
                        <Link
                          href={`/orders/${encodeURIComponent(order.orderId)}`}
                          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary"
                        >
                          {vt('m2cee5f8a9557')}
                          <ArrowUpRight
                            aria-hidden="true"
                            className="h-4 w-4"
                          />
                        </Link>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {mode === 'SELLER'
                          ? order.buyerBusinessName
                          : consignments
                              .map((c) => c.supplierName)
                              .filter(
                                (value, index, self) =>
                                  self.indexOf(value) === index,
                              )
                              .join(', ') || vt('mbadea4b07a63')}
                      </p>
                      {consignments.length ? (
                        consignments.map((c) => (
                          <Link
                            key={c.consignmentId}
                            href={`/orders/${encodeURIComponent(order.orderId)}#${mode === 'SELLER' ? 'pickup' : 'consignment'}-${encodeURIComponent(c.consignmentId)}`}
                            className="block space-y-2 rounded-xl border bg-muted/20 p-3 hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="min-w-0 text-sm font-medium break-words">
                                {c.items
                                  .map(
                                    (i) =>
                                      `${i.productTitle} · ${i.quantityText ?? i.quantity} ${i.unit}`,
                                  )
                                  .join(', ') || vt('mac2a0b27b20b')}
                              </p>
                              <span
                                className={`rounded-full border px-2 py-1 text-xs font-medium ${cargoStage(c) === 'moving' ? 'border-primary/20 bg-accent text-primary' : 'bg-card text-muted-foreground'}`}
                              >
                                {stageLabels[cargoStage(c)]}
                              </span>
                            </div>
                            <p className="text-sm break-words text-muted-foreground">
                              {c.originLocation || vt('m91dc4c6f371d')} →{' '}
                              {c.destinationLocation || vt('m730f66958d23')}
                            </p>
                            {c.estimatedDeliveryAt &&
                              Number.isFinite(
                                Date.parse(c.estimatedDeliveryAt),
                              ) && (
                                <p className="text-xs text-muted-foreground">
                                  {vt('ma0759b122401')}{' '}
                                  {new Date(
                                    c.estimatedDeliveryAt,
                                  ).toLocaleString(workflowLocale)}{' '}
                                  {vt('m3c4ca9a20a6d')}
                                </p>
                              )}
                          </Link>
                        ))
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          {vt('m6cf8171d70b5')}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : unavailableOrders > 0 ? null : (
              <Empty
                title={
                  mode === 'BUYER' ? vt('m4efc1971629b') : vt('m840a12925069')
                }
                text={
                  mode === 'BUYER' ? vt('me4f812d216a9') : vt('medb15ad801ee')
                }
                href={mode === 'BUYER' ? '/catalogue' : '/listings'}
                action={
                  mode === 'BUYER' ? 'Browse catalogue' : 'Manage listings'
                }
              />
            ))}
        </Panel>
        <Panel
          title={vt('mf93298c2be57')}
          icon={<MessageSquare aria-hidden="true" className="h-5 w-5" />}
          href="/negotiations"
          link={vt('m2bdd45cefc8f')}
        >
          <DataNotice query={threadsQuery} label={vt('m5c0dc939187d')} />
          {threadsQuery.data !== undefined &&
            (threads.length ? (
              <div className="space-y-3">
                {threads.slice(0, 4).map((thread) => (
                  <Link
                    key={thread.id}
                    href={`/negotiations?offer=${encodeURIComponent(thread.id)}`}
                    className="block rounded-xl border p-3 hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <p className="font-semibold break-words">
                      {thread.productTitle}
                    </p>
                    <p className="mt-1 text-sm break-words text-muted-foreground">
                      {mode === 'BUYER' ? thread.sellerName : thread.buyerName}
                    </p>
                    <p className="mt-2 text-xs font-medium text-primary">
                      {threadAction(thread, businessId)
                        ? vt('m004cf21d198e')
                        : thread.proposerBusinessId === businessId
                          ? vt('mcf4e5e269f17')
                          : vt('mf2f5723a2045')}
                    </p>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-muted/30 p-4 text-sm text-muted-foreground">
                {vt('mff6979e95153')}
              </p>
            ))}
        </Panel>
      </div>

      {mode === 'SELLER' && (
        <Panel
          title={vt('m1def1ed931de')}
          icon={<Boxes aria-hidden="true" className="h-5 w-5" />}
          href="/listings"
          link={vt('m16ea02b2c40f')}
        >
          <DataNotice query={listingsQuery} label={vt('m8a836f245cd6')} />
          {listingsQuery.data !== undefined &&
            (listings.length ? (
              <div className="grid gap-3 md:grid-cols-2">
                {listings.slice(0, 4).map((lot) => (
                  <article
                    key={lot.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold break-words">{lot.title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {lot.availableQuantity} {lot.unit} ·{' '}
                        {lot.originLocation}
                      </p>
                      <p className="mt-2 text-sm font-medium">
                        ₹
                        {lot.sellerAskingPricePerUnit.toLocaleString(
                          workflowLocale,
                        )}{' '}
                        / {lot.unit}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {lot.status === 'draft'
                          ? vt('m25700c04407c')
                          : lot.status === 'out_of_stock'
                            ? vt('m5989dfea73ea')
                            : lot.status === 'inactive'
                              ? vt('mac7c949f1211')
                              : vt('m2ef42ec21d93')}
                      </p>
                    </div>
                    <EditListingDialog
                      product={lot}
                      onListingUpdated={() => {
                        void listingsQuery.refetch();
                      }}
                      trigger={
                        <Button
                          type="button"
                          variant="outline"
                          disabled={
                            listingsQuery.isError || listingsQuery.isFetching
                          }
                          aria-label={vt('mf1be7e63b84c', { v0: lot.title })}
                        >
                          {vt('meb1d952e8e05')}
                        </Button>
                      }
                    />
                  </article>
                ))}
              </div>
            ) : (
              <Empty
                title={vt('m626a2c032bb7')}
                text={vt('ma56d09fc036e')}
                href="/listings"
                action="Manage listings"
              />
            ))}
          <div className="mt-4 border-t pt-4 text-sm text-muted-foreground">
            <DataNotice query={allowanceQuery} label={vt('mec47d87123f3')} />
            {allowanceQuery.data && !allowanceQuery.isError && (
              <p>
                {vt('mac159e00394c')}{' '}
                <strong className="text-foreground">
                  {allowanceQuery.data.remainingToday} {vt('m28391d3bc64e')}{' '}
                  {allowanceQuery.data.limit}
                </strong>
              </p>
            )}
            {listingsAvailable && (
              <p className="mt-1">
                {listings.filter((l) => l.status === 'active').length}{' '}
                {vt('mce2cc074b578')}
              </p>
            )}
          </div>
        </Panel>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-5 text-sm">
        <p className="text-muted-foreground">
          {vt('mcfdc24abe0fa')}{' '}
          {mode === 'BUYER' ? vt('m1c168adb00d2') : vt('m38959f1f9df9')}:{' '}
          <strong className="text-foreground">
            {ordersAvailable && goods !== null
              ? formatPaymentMinor(goods)
              : vt('mca1844969742')}
          </strong>
          <span className="mt-1 block text-xs">{vt('mbd58cd2e233b')}</span>
        </p>
        <div className="flex flex-wrap gap-4">
          {mode === 'BUYER' && (
            <Link
              href="/rfqs"
              className="inline-flex min-h-11 items-center font-semibold text-primary underline"
            >
              {vt('md9ce1ea92c63')}
            </Link>
          )}
          <Link
            href="/profile"
            className="inline-flex min-h-11 items-center text-muted-foreground underline"
          >
            {vt('md696a35bdd18')}
          </Link>
          <Link
            href="/subscription"
            className="inline-flex min-h-11 items-center text-muted-foreground underline"
          >
            {vt('m4999c6c6c7ba')}
          </Link>
        </div>
      </div>
    </div>
  );
}
function Metric({
  label,
  value,
  detail,
}: {
  label: string;
  value: string | number;
  detail: string;
}) {
  const workflowText = useWorkflowPresentation();

  return (
    <div className="min-w-0 space-y-2 rounded-xl border bg-card p-4">
      <p className="text-sm text-muted-foreground">{workflowText(label)}</p>
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{workflowText(detail)}</p>
    </div>
  );
}
function Panel({
  title,
  icon,
  href,
  link,
  children,
  className = '',
}: {
  title: string;
  icon: ReactNode;
  href: string;
  link: string;
  children: ReactNode;
  className?: string;
}) {
  const workflowText = useWorkflowPresentation();

  return (
    <section
      aria-label={title}
      className={`min-w-0 overflow-hidden rounded-2xl border bg-card shadow-sm ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <span className="text-primary">{icon}</span>
          {title}
        </h2>
        <Link
          href={href}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary"
        >
          {workflowText(link)}
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>
      <div className="space-y-3 p-5">{children}</div>
    </section>
  );
}
function Empty({
  title,
  text,
  href,
  action,
}: {
  title: string;
  text: string;
  href: string;
  action: string;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-dashed bg-muted/20 p-5">
      <Package aria-hidden="true" className="h-6 w-6 text-primary" />
      <h3 className="font-semibold">{title}</h3>
      <p className="text-sm text-muted-foreground">{text}</p>
      <Link
        href={href}
        className="inline-flex min-h-11 items-center font-semibold text-primary underline"
      >
        {action}
      </Link>
    </div>
  );
}
type QueryState = {
  isError: boolean;
  isFetching: boolean;
  data: unknown;
  dataUpdatedAt: number;
  refetch: () => unknown;
};
function DataNotice({ query, label }: { query: QueryState; label: string }) {
  const workflowText = useWorkflowPresentation();

  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

  return (
    <>
      {query.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"
        >
          <p>
            {query.data === undefined
              ? vt('me86a671d383e', { v0: label })
              : vt('mddde736aafc0', { v0: label })}
          </p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="inline-flex min-h-11 items-center gap-1 font-semibold underline"
          >
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            {vt('m942087cc2d41')} {workflowText(label)}
          </button>
        </div>
      ) : query.isFetching ? (
        <p role="status" className="text-sm text-muted-foreground">
          {vt('mdc380888c4e2')} {workflowText(label)}…
        </p>
      ) : query.dataUpdatedAt > 0 ? (
        <p className="text-xs text-muted-foreground">
          {vt('m0c72b4cc5d0e')}{' '}
          {new Date(query.dataUpdatedAt).toLocaleTimeString(workflowLocale, {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
      ) : null}
    </>
  );
}
