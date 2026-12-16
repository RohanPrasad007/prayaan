'use client';
import { useOrderAnchor } from '@/features/orders/use-order-anchor';
import {
  cargoStage,
  orderStage,
  orderNextAction,
  visibleConsignments,
  ordersBackPath,
  preserveOrdersView,
} from '@/features/orders/orders-list';
import { SplitDeliveryPanel } from '@/features/orders/components/split-delivery-panel';
import { ConsignmentFulfilment } from '@/features/orders/components/consignment-fulfilment';
import { ConsignmentAssignment } from '@/features/orders/components/consignment-assignment';
import { BusinessReviews } from '@/features/reviews/business-reviews';
import { ConsignmentReview } from '@/features/reviews/consignment-review';
import { ConsignmentWeight } from '@/features/weight-variance/consignment-weight';
import { ConsignmentDocuments } from '@/features/documents/consignment-documents';
import { ConsignmentContacts } from '@/features/contacts/consignment-contacts';
import { ConsignmentEway } from '@/features/eway/consignment-eway';
import { OrderBank } from '@/features/direct-bank/order-bank';
import { SafeReorder } from '@/features/wholesale/safe-reorder';
import { LandedCost } from '@/features/wholesale/landed-cost';
import { SaleUnitDetails } from '@/features/wholesale/sale-unit-details';

import React, { useState, useEffect, useCallback, use, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  Truck,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  Lock,
  MapPin,
  Clock,
  Package,
  Calendar,
  AlertTriangle,
  FileText,
  Sparkles,
  Award,
  FileCheck,
} from 'lucide-react';
import { AggregateOrder } from '@/types/order';
import { orderService } from '@/services';
import { orderApiService } from '@/services/api/order-api.service';
import { paymentApiService } from '@/services/api/payment-api.service';
import { APP_CONFIG } from '@/lib/constants';
import { BRAND_CONFIG } from '@/config/brand';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { toast } from 'sonner';
import { Skeleton } from '@vt/ui/components/skeleton';
import { BuyerDeliveryReceipts } from '@/features/orders/components/buyer-delivery-receipts';
import { ConsignmentTransport } from '@/features/orders/components/consignment-transport';
import {
  freightLabel,
  normalizeFreightView,
} from '@/features/orders/freight-view';
import { formatPaymentMinor } from '@/features/orders/payment-summary';
import {
  OrderFinancials,
  isBuyerFinancialView,
} from '@/features/orders/components/order-financials';
import { OrderSummaryDialog } from '@/features/orders/components/order-summary-dialog';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { CarrierQuotePanel } from '@/features/orders/components/carrier-quote-panel';
import {
  useWorkflowLocale,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ returnTo?: string | string[] }>;
}

function displayMoney(minor: unknown, legacy: unknown): string {
  if (
    (typeof minor === 'string' && /^\d+$/.test(minor)) ||
    (typeof minor === 'number' && Number.isSafeInteger(minor) && minor >= 0)
  )
    return formatPaymentMinor(String(minor));
  return typeof legacy === 'number' && Number.isFinite(legacy) && legacy >= 0
    ? new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
      }).format(legacy)
    : 'Unavailable';
}

function isOrderNotFound(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const response = error as { status?: unknown; statusCode?: unknown };
  return response.status === 404 || response.statusCode === 404;
}

export default function OrderDetailPage({
  params,
  searchParams,
}: OrderDetailPageProps) {
  const returnTo = ordersBackPath(
    searchParams ? use(searchParams).returnTo : undefined,
  );
  const { id } = use(params);
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  return (
    <ScopedOrderDetail
      key={`${status === 'authenticated' ? user?.id : ''}:${activeBusinessId || user?.business?.id || ''}:${id}`}
      id={id}
      returnTo={returnTo}
    />
  );
}
function ScopedOrderDetail({ id, returnTo }: { id: string; returnTo: string }) {
  const workflowText = useWorkflowPresentation();
  const vt = useWorkflowMessages();
  const workflowLocale = useWorkflowLocale();
  const { user, status } = useAuth();
  const { activeBusinessId, hasCapability } = useWorkspace();

  const businessId = activeBusinessId || user?.business?.id || '';
  const orderQuery = useQuery({
    queryKey: vendorQueryKeys.order(user?.id ?? '', businessId, id),
    queryFn: () => orderService.getOrderById(id, businessId),
    enabled:
      status === 'authenticated' && Boolean(user?.id && businessId && id),
    refetchOnMount: 'always',
  });
  const order: AggregateOrder | null = orderQuery.data ?? null;
  useOrderAnchor(order?.orderId, 'consignment-');
  useOrderAnchor(order?.orderId, 'pickup-');
  const canSell = status === 'authenticated' && hasCapability('SELLER');
  const isOrderBuyer =
    status === 'authenticated' &&
    hasCapability('BUYER') &&
    Boolean(order?.buyerId && order.buyerId === businessId);
  const lifetime = useRef({
    active: true,
    paymentBusy: false,
  });
  useEffect(() => {
    const life = lifetime.current;
    life.active = true;
    return () => {
      life.active = false;
    };
  }, []);
  const loading = orderQuery.isPending && orderQuery.isFetching;
  const [payingBalance, setPayingBalance] = useState(false);

  // A membership in another business never grants an action in the selected workspace.
  const isSellerForConsignment = useCallback(
    (supplierId?: string) =>
      canSell && Boolean(supplierId && supplierId === businessId),
    [canSell, businessId],
  );

  const loadOrder = async () => {
    if (!lifetime.current.active)
      throw new Error('The order workspace changed.');
    const result = await orderQuery.refetch();
    if (result.error) throw result.error;
  };

  const handlePayBalance = async () => {
    if (
      !order ||
      !isOrderBuyer ||
      !isBuyerFinancialView(order, businessId) ||
      order.paymentSummary?.state !== 'AVAILABLE' ||
      order.paymentSummary.balanceDueMinor === null ||
      BigInt(order.paymentSummary.balanceDueMinor) <= 0n ||
      order.status !== 'delivered' ||
      orderQuery.isFetching ||
      orderQuery.isError ||
      lifetime.current.paymentBusy ||
      !lifetime.current.active
    )
      return;
    lifetime.current.paymentBusy = true;
    try {
      setPayingBalance(true);
      await paymentApiService.simulateOrderBalancePayment({
        orderId: order.orderId,
        method: 'upi',
      });
      if (lifetime.current.active) await loadOrder();
    } catch (err: any) {
      if (!lifetime.current.active) return;
      // A lost write reply is not proof of failure. Reconcile before another attempt.
      try {
        await loadOrder();
      } catch {
        /* Query error blocks further actions. */
      }
      if (lifetime.current.active)
        toast.error(
          workflowText(
            err?.message ||
              'Could not confirm the simulation record; review current order state.',
          ),
        );
    } finally {
      lifetime.current.paymentBusy = false;
      if (lifetime.current.active) setPayingBalance(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto max-w-5xl space-y-4 px-4 py-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (orderQuery.isError && !isOrderNotFound(orderQuery.error)) {
    return (
      <div
        role="alert"
        className="container mx-auto max-w-xl space-y-4 px-4 py-16 text-center"
      >
        <h2 className="font-space text-2xl font-bold text-[#112218]">
          {vt('m8b7f55320d26')}
        </h2>
        <p className="text-sm text-[#475D50]">{vt('m5fb19504411e')}</p>
        <Button onClick={() => void orderQuery.refetch()}>
          {vt('m942087cc2d41')}
        </Button>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="container mx-auto max-w-xl space-y-4 px-4 py-16 text-center">
        <div className="shadow-stamp-sm mx-auto flex h-12 w-12 items-center justify-center rounded border border-[#165B33] bg-[#E6F4EC] text-[#104426]">
          <Truck className="h-6 w-6" />
        </div>
        <h2 className="font-space text-2xl font-bold text-[#112218]">
          {vt('m08b62bea422a')}
        </h2>
        <p className="text-sm text-[#475D50]">
          {vt('mbdd80aaeed24')}
          {id}
          {vt('m4039b0b4c28a')}
        </p>
        <Button asChild className="shadow-stamp font-bold">
          <Link href={returnTo}>{vt('m2d6ea6df9770')}</Link>
        </Button>
      </div>
    );
  }

  const buyerFinancialView =
    isOrderBuyer && isBuyerFinancialView(order, businessId);
  const advanceRecord = buyerFinancialView
    ? order.advancePaymentRecord
    : undefined;
  const hasBalancePaid = buyerFinancialView && !!order.balancePaymentRecord;
  const ownSellerCargo = order.consignments.some((c) =>
    isSellerForConsignment(c.supplierId),
  );
  const hasTaskWorkspace = isOrderBuyer || ownSellerCargo;
  const displayedCargo = visibleConsignments(order, businessId);
  const nextAction = orderNextAction(order, businessId);
  const nextHref =
    !isOrderBuyer &&
    ['Prepare pickup', 'Manage pickup'].includes(nextAction.label)
      ? `#pickup-${displayedCargo.find((c) => nextAction.href.endsWith(encodeURIComponent(c.consignmentId)))?.consignmentId ?? ''}`
      : nextAction.label === 'Review freight' ||
          nextAction.label === 'Review demo advance'
        ? '#order-freight'
        : nextAction.label === 'Review delivery PIN'
          ? '#order-deliveries'
          : nextAction.label === 'View delivery summary' ||
              nextAction.label === 'View cancelled order'
            ? '#order-history'
            : '#order-deliveries';
  const isDelivered = order.status === 'delivered';

  return (
    <div className="container mx-auto max-w-6xl space-y-6 px-4 py-6 text-[#112218] sm:px-6 sm:py-8">
      {/* Breadcrumb Navigation */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <nav
          aria-label={vt('m2bd873d6c734')}
          className="flex items-center gap-2 font-mono text-xs text-[#526A5B]"
        >
          <Link
            href="/dashboard"
            className="transition-colors hover:text-[#104426]"
          >
            {vt('m67b696468610')}{' '}
          </Link>
          <span>/</span>
          <Link
            href={returnTo}
            className="transition-colors hover:text-[#104426]"
          >
            {vt('mb7e8acdd522e')}
          </Link>
          <span>/</span>
          <span className="font-bold text-[#112218]">
            {order.orderReference}
          </span>
        </nav>

        <div className="flex max-w-full flex-wrap items-center gap-2 self-start sm:self-auto">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="min-h-11 border border-[#D7E4DC] text-sm font-medium"
          >
            <Link href={returnTo}>
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />{' '}
              {vt('mea32975230c5')}{' '}
            </Link>
          </Button>

          <OrderSummaryDialog order={order} businessId={businessId} />

          {!isOrderBuyer && (
            <Button
              asChild
              size="sm"
              variant="outline"
              className="min-h-11 text-sm font-medium"
            >
              <Link
                href={preserveOrdersView(
                  `/orders/${order.orderId}/fulfilment`,
                  returnTo,
                )}
              >
                <FileCheck className="mr-1 h-3.5 w-3.5" />{' '}
                {vt('mde6ca63b316c')}{' '}
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Header Banner */}
      <div
        id="order-overview"
        className="scroll-mt-24 space-y-4 rounded-xl border border-[#D7E4DC] bg-white p-5 sm:p-6"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold break-words text-[#112218] sm:text-3xl">
                {order.orderReference}
              </h1>
              <Badge variant="outline">
                {vt('m40d6ecf00dc3')} {workflowText(orderStage(order.status))}
              </Badge>
              {order.contractTermsRef && (
                <Badge
                  variant="outline"
                  className="flex items-center gap-1 border-[#15803D] bg-white font-mono text-[10px] text-[#15803D]"
                >
                  <ShieldCheck className="h-3 w-3" />
                  {order.contractTermsRef}
                </Badge>
              )}
            </div>
            <p className="text-sm text-[#475D50]">
              {isOrderBuyer
                ? vt('m99144eb4d4af', {
                    v0: order.buyerBusinessName || 'your business',
                    v1: order.consignments.length,
                    v2:
                      order.consignments.length === 1
                        ? 'delivery'
                        : 'deliveries',
                  })
                : vt('mfd2d691ba7df', {
                    v0: order.buyerBusinessName || 'Buyer',
                    v1: displayedCargo.length,
                  })}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">
            <Button asChild variant="outline" size="sm">
              <Link href="/issues">{vt('m134dd8fac98e')}</Link>
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-[#D7E4DC] pt-3 text-sm text-[#475D50]">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-[#165B33]" />
            <span>
              {vt('m69d70e6803be')}{' '}
              {new Date(order.createdAt).toLocaleDateString(workflowLocale, {
                dateStyle: 'medium',
              })}
            </span>
          </div>
          <Badge variant="demo" className="text-[10px]">
            {APP_CONFIG.simulatedPaymentDisclaimer}
          </Badge>
        </div>
      </div>

      {hasTaskWorkspace && (
        <>
          <section
            aria-label={vt('md6c92918d662')}
            className="rounded-xl border border-[#BDD8C6] bg-[#EAF4EE] p-5"
          >
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold tracking-wide text-[#165B33]">
                  {vt('md6c92918d662')}{' '}
                </p>
                <h2 className="text-lg font-semibold text-[#112218]">
                  {workflowText(nextAction.label)}
                </h2>
                <p className="max-w-2xl text-sm text-[#475D50]">
                  {nextAction.label === 'Review freight'
                    ? vt('m71292427bb91')
                    : workflowText(nextAction.hint)}
                </p>
              </div>
              <Button asChild className="min-h-11 shrink-0">
                <Link href={nextHref}>{workflowText(nextAction.label)}</Link>
              </Button>
            </div>
            {orderQuery.isFetching && (
              <p role="status" className="mt-3 text-sm">
                {vt('m05d1bc031f29')}{' '}
              </p>
            )}
          </section>
          <nav
            aria-label={vt('ma294fb69792f')}
            className="flex flex-wrap gap-2 rounded-xl border border-[#D7E4DC] bg-white p-2"
          >
            {[
              ['order-overview', 'Overview'],
              [
                'order-deliveries',
                `${isOrderBuyer ? 'Deliveries' : 'Pickup & goods'} (${displayedCargo.length})`,
              ],
              ...(isOrderBuyer ? [['order-freight', 'Freight & advance']] : []),
              ['order-payments', 'Payments'],
              ['order-history', 'Documents & history'],
            ].map(([target, label]) => (
              <Link
                key={target}
                href={`#${target}`}
                className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-[#165B33] hover:bg-[#EAF4EE] focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {label}
              </Link>
            ))}
          </nav>
        </>
      )}
      {isOrderBuyer && (
        <dl
          aria-label={vt('m01c22b44d35f')}
          className="grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          <div className="rounded-xl border border-[#D7E4DC] bg-white p-4">
            <dt className="text-sm text-[#475D50]">{vt('m735935e2a82e')}</dt>
            <dd className="mt-1 text-xl font-semibold">
              {buyerFinancialView
                ? displayMoney(order.goodsSubtotalMinor, undefined)
                : vt('mca1844969742')}
            </dd>
          </div>
          <div className="rounded-xl border border-[#D7E4DC] bg-white p-4">
            <dt className="text-sm text-[#475D50]">{vt('mc1d0a806252f')}</dt>
            <dd className="mt-1 font-semibold">
              {order.freightView?.state === 'ACCEPTED'
                ? vt('ma00fb0c50741')
                : order.freightView?.state === 'ESTIMATED'
                  ? vt('mb8df80977a59')
                  : vt('mbc1c29a467ae')}
            </dd>
          </div>
          <div className="rounded-xl border border-[#D7E4DC] bg-white p-4">
            <dt className="text-sm text-[#475D50]">{vt('mf7790ac76812')} </dt>
            <dd className="mt-1 font-semibold">
              {
                order.consignments.filter((c) =>
                  Boolean(c.deliveryReceiptVerifiedAt),
                ).length
              }{' '}
              {vt('m28391d3bc64e')} {order.consignments.length}
            </dd>
            <p className="mt-1 text-xs text-[#475D50]">
              {vt('m27eaf29c82b4')}{' '}
            </p>
          </div>
        </dl>
      )}
      <div id="order-freight" className="scroll-mt-24">
        {(order.status === 'placed' || order.status === 'confirmed') &&
          isOrderBuyer && (
            <CarrierQuotePanel
              orderId={order.orderId}
              buyerBusinessId={order.buyerId}
              orderLabel={order.orderReference}
              buyerLabel={order.buyerBusinessName}
              consignmentIds={order.consignments
                .filter((consignment) => consignment.status !== 'cancelled')
                .map((consignment) => consignment.consignmentId)}
              onPaid={loadOrder}
            />
          )}
      </div>

      {/* Advance Payment Confirmation Alert */}
      {advanceRecord && (
        <Alert
          variant="success"
          className="border border-[#15803D] bg-[#F4F9F4]"
        >
          <CheckCircle2 className="h-5 w-5 text-[#15803D]" />
          <div className="flex flex-1 flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <AlertTitle className="font-mono text-xs font-bold text-[#15803D] uppercase">
                {vt('m0d4941de9513')}
              </AlertTitle>
              <AlertDescription className="text-xs text-[#112218]">
                ₹{advanceRecord.amount.toLocaleString(workflowLocale)} (
                {advanceRecord.method.toUpperCase()}
                {vt('m562441b590e0')}{' '}
                <strong>{advanceRecord.transactionReference}</strong>.
              </AlertDescription>
            </div>
            <Badge
              variant="outline"
              className="shrink-0 self-start border-[#15803D] bg-white font-mono text-[10px] text-[#15803D] sm:self-center"
            >
              {vt('m9fbee1fa2fcd')}
            </Badge>
          </div>
        </Alert>
      )}

      {/* Balance Payment Confirmation Alert */}
      {hasBalancePaid && (
        <Alert
          variant="success"
          className="border border-[#15803D] bg-[#F4F9F4]"
        >
          <CheckCircle2 className="h-5 w-5 text-[#15803D]" />
          <div className="flex flex-1 flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <AlertTitle className="font-mono text-xs font-bold text-[#15803D] uppercase">
                {vt('mb213b3b873f1')}
              </AlertTitle>
              <AlertDescription className="text-xs text-[#112218]">
                ₹
                {order.balancePaymentRecord?.amount.toLocaleString(
                  workflowLocale,
                )}{' '}
                {vt('m51a33b6e4c40')}
              </AlertDescription>
            </div>
            <Badge
              variant="outline"
              className="shrink-0 self-start border-[#15803D] bg-white font-mono text-[10px] text-[#15803D] sm:self-center"
            >
              {vt('m9fbee1fa2fcd')}
            </Badge>
          </div>
        </Alert>
      )}

      <section
        id="order-deliveries"
        aria-label={vt('m2eb75b5144e5')}
        className="scroll-mt-24 space-y-5"
      >
        {isOrderBuyer && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{vt('m5f743a8bf342')}</h2>
            <Button asChild variant="outline" className="min-h-11">
              <Link
                href={preserveOrdersView(
                  `/orders/${order.orderId}/fulfilment`,
                  returnTo,
                )}
              >
                {vt('mde6ca63b316c')}{' '}
              </Link>
            </Button>
          </div>
        )}
        {isOrderBuyer && user?.id && (
          <BuyerDeliveryReceipts
            order={order}
            userId={user.id}
            businessId={businessId}
            readValid={!orderQuery.isError && !orderQuery.isFetching}
            refreshing={orderQuery.isFetching}
            onSaved={async () => {
              const result = await orderQuery.refetch();
              if (result.error) throw result.error;
              if (!result.data)
                throw new Error('Current delivery readback is unavailable.');
            }}
          />
        )}

        {isOrderBuyer && user?.id && (
          <details className="rounded-xl border border-[#D7E4DC] bg-white p-4">
            <summary className="min-h-11 cursor-pointer py-3 font-medium">
              {vt('m4b8ee0f4175c')}{' '}
            </summary>
            <SplitDeliveryPanel
              order={order}
              userId={user.id}
              businessId={businessId}
              onSaved={async () => {
                const result = await orderQuery.refetch();
                if (result.error) throw result.error;
              }}
            />
          </details>
        )}
        {/* Active Order Corridor Map Presentation */}
        <details className="rounded-xl border border-[#D7E4DC] bg-white p-4">
          <summary className="min-h-11 cursor-pointer py-3 font-medium">
            {vt('m23571c7b59ed')}{' '}
          </summary>
          <ConsignmentTransport
            order={{ ...order, consignments: displayedCargo }}
          />
        </details>
      </section>

      {/* Two-Column Details */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        {/* Left Column: Consignments & Timeline */}
        <div className="space-y-6 lg:col-span-2">
          {/* Supplier Consignments */}
          <div className="space-y-4">
            <h2 className="flex flex-wrap items-center justify-between gap-2 text-lg font-semibold text-[#112218]">
              <span>
                {isOrderBuyer ? vt('md359f2a7710e') : vt('m8753d2524a0c')} (
                {displayedCargo.length})
              </span>
              <span className="font-mono text-xs font-normal text-[#526A5B] lowercase">
                {vt('m0427318d09de')}{' '}
              </span>
            </h2>

            {displayedCargo.map((consignment, idx) => (
              <Card
                key={consignment.consignmentId}
                id={`consignment-${consignment.consignmentId}`}
                className="shadow-earth-sm scroll-mt-24 overflow-hidden border border-[#D7E4DC] bg-white"
              >
                <CardHeader className="flex flex-col justify-between gap-2 border-b border-[#D7E4DC] bg-[#F0F5F2] p-4 pb-2 sm:flex-row sm:items-center">
                  <div>
                    <span className="font-mono text-[10px] font-bold text-[#165B33] uppercase">
                      {vt('mb7b3ed2060cd')} {idx + 1}
                    </span>
                    <h4 className="flex items-center gap-1.5 text-base font-semibold text-[#112218]">
                      <ShieldCheck className="h-4 w-4 text-[#15803D]" />
                      {consignment.supplierName}
                    </h4>
                    <Link
                      className="text-sm underline"
                      href={`/operations/address-changes?consignmentId=${encodeURIComponent(consignment.consignmentId)}`}
                    >
                      {vt('ma00701a5b494')}{' '}
                    </Link>
                  </div>
                  <div className="flex min-w-0 items-start gap-1.5 text-sm text-[#475D50]">
                    <MapPin className="h-3.5 w-3.5 text-[#165B33]" />
                    <span className="min-w-0 break-words">
                      {consignment.originLocation} →{' '}
                      {consignment.destinationLocation}
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 p-4 text-sm">
                  {(isOrderBuyer || ownSellerCargo) && (
                    <p className="inline-flex rounded-full bg-[#EAF4EE] px-3 py-1 text-sm font-medium text-[#165B33]">
                      {vt('mddad51e3d7ec')}{' '}
                      {workflowText(cargoStage(consignment))}
                    </p>
                  )}
                  {consignment.estimatedDeliveryAt && (
                    <p>
                      {vt('ma0759b122401')}{' '}
                      {new Date(consignment.estimatedDeliveryAt).toLocaleString(
                        workflowLocale,
                      )}{' '}
                      {vt('mb780ca84fff6')}
                    </p>
                  )}
                  <ConsignmentAssignment
                    cargo={consignment}
                    refreshing={orderQuery.isFetching}
                    onRefresh={() => {
                      void orderQuery.refetch();
                    }}
                  />

                  {isSellerForConsignment(consignment.supplierId) &&
                    user?.id && (
                      <ConsignmentFulfilment
                        key={`pickup:${user.id}:${businessId}:${consignment.consignmentId}`}
                        order={order}
                        cargo={consignment}
                        userId={user.id}
                        businessId={businessId}
                        workspace="SELLER"
                        canSell={canSell}
                        canBuy={false}
                        readValid={
                          !orderQuery.isError && !orderQuery.isFetching
                        }
                        onSaved={async () => {
                          const result = await orderQuery.refetch();
                          if (result.error) throw result.error;
                          if (!result.data)
                            throw Error(
                              'Current order readback is unavailable.',
                            );
                        }}
                      />
                    )}
                  {/* Consignment Items */}
                  <div className="space-y-3">
                    {consignment.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D7E4DC] py-3 text-[#475D50]"
                      >
                        <div>
                          <span className="font-bold text-[#112218]">
                            {item.productTitle}
                          </span>
                          <p className="mt-1 text-sm">
                            {item.quantityText ?? item.quantity} {item.unit} ·{' '}
                            {displayMoney(
                              item.unitPriceMinor,
                              item.pricePerUnit,
                            )}{' '}
                            / {item.unit}
                          </p>
                          <details className="mt-1 text-xs">
                            <summary className="min-h-11 cursor-pointer py-3">
                              {vt('mcb4e622e4965')}{' '}
                            </summary>
                            <SaleUnitDetails
                              unit={item.unit}
                              unitsPerPack={item.unitsPerPackSnapshot}
                              quantity={item.quantityText ?? item.quantity}
                              historical
                            />
                          </details>
                        </div>
                        <span className="num-tabular font-bold text-[#112218]">
                          {displayMoney(item.lineTotalMinor, item.subtotal)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Financial subtotal */}
                  <div className="space-y-1 pt-1">
                    <div className="flex justify-between text-[#475D50]">
                      <span>{vt('m23ad43ae8390')}</span>
                      <span className="num-tabular font-bold">
                        {displayMoney(
                          consignment.goodsSubtotalMinor,
                          consignment.goodsSubtotal,
                        )}
                      </span>
                    </div>
                    <p>
                      {workflowText(
                        freightLabel(
                          normalizeFreightView(
                            consignment.freightView,
                            isOrderBuyer ? 'BUYER_ORDER' : 'SELLER_GOODS',
                          ),
                        ),
                      )}
                    </p>
                    {isOrderBuyer && (
                      <div className="flex justify-between border-t border-[#D7E4DC] pt-1 font-bold text-[#112218]">
                        <span>{vt('m9ff9d1e4fdb3')}</span>
                        <span>
                          {consignment.freightView?.state === 'ACCEPTED' &&
                          consignment.consignmentTotalMinor != null
                            ? formatPaymentMinor(
                                String(consignment.consignmentTotalMinor),
                              )
                            : vt('mca1844969742')}
                        </span>
                      </div>
                    )}
                  </div>

                  <details className="rounded-lg border border-[#D7E4DC] p-3">
                    <summary className="min-h-11 cursor-pointer py-3 font-medium">
                      {vt('ma17bff60a0cb')}{' '}
                    </summary>
                    <div className="space-y-4 pt-3">
                      <BusinessReviews
                        businessId={consignment.supplierId}
                        label={consignment.supplierName || vt('me4581e4d0bd9')}
                      />
                      {(isOrderBuyer ||
                        isSellerForConsignment(consignment.supplierId)) && (
                        <>
                          <ConsignmentWeight
                            consignmentId={consignment.consignmentId}
                            businessId={businessId}
                            buyerBusinessId={order.buyerId}
                            sellerBusinessId={consignment.supplierId}
                            status={
                              consignment.backendStatus ?? consignment.status
                            }
                          />
                          <ConsignmentContacts
                            order={order}
                            cargo={consignment}
                            readValid={
                              !orderQuery.isError && !orderQuery.isFetching
                            }
                            onSaved={async () => {
                              const result = await orderQuery.refetch();
                              if (result.error) throw result.error;
                              if (!result.data)
                                throw Error(
                                  'Current order contact readback is unavailable.',
                                );
                            }}
                          />
                          {!isOrderBuyer && (
                            <>
                              <ConsignmentEway
                                consignmentId={consignment.consignmentId}
                                sellerBusinessId={consignment.supplierId}
                                buyerBusinessId={order.buyerId}
                                status={
                                  consignment.backendStatus ??
                                  consignment.status
                                }
                              />
                              <ConsignmentDocuments
                                tripId={consignment.tripId ?? ''}
                                consignmentId={consignment.consignmentId}
                                orderId={order.orderId}
                                businessId={businessId}
                                buyerBusinessId={order.buyerId}
                                sellerBusinessId={consignment.supplierId}
                              />
                            </>
                          )}
                          <ConsignmentReview
                            consignmentId={consignment.consignmentId}
                            businessId={businessId}
                            delivered={
                              (
                                consignment.backendStatus ?? consignment.status
                              ).toUpperCase() === 'DELIVERED'
                            }
                          />
                        </>
                      )}
                    </div>
                  </details>
                </CardContent>
              </Card>
            ))}
          </div>

          <OrderBank
            order={order}
            onSaved={async () => {
              const result = await orderQuery.refetch();
              if (result.error) throw result.error;
              if (!result.data)
                throw Error('Current order release readback is unavailable.');
            }}
          />
          <details
            id="order-history"
            className="scroll-mt-24 rounded-xl border border-[#D7E4DC] bg-white p-4"
          >
            <summary className="min-h-11 cursor-pointer py-3 text-base font-semibold">
              {vt('md711d0b6f8a7')}{' '}
            </summary>
            <p className="mb-4 text-sm text-[#475D50]">
              {vt('md32b46b6fd60')}{' '}
            </p>
            {isOrderBuyer &&
              order.consignments.map((consignment) => (
                <details
                  key={consignment.consignmentId}
                  className="mb-4 rounded-lg border border-[#D7E4DC] p-3"
                >
                  <summary className="min-h-11 cursor-pointer py-3 font-medium">
                    {consignment.supplierName || vt('m01498fa31d5a')} ·{' '}
                    {consignment.destinationLocation || vt('m730f66958d23')}{' '}
                    {vt('m0e023d9c5bfc')}{' '}
                  </summary>
                  <div className="space-y-4 pt-3">
                    <ConsignmentEway
                      consignmentId={consignment.consignmentId}
                      sellerBusinessId={consignment.supplierId}
                      buyerBusinessId={order.buyerId}
                      status={consignment.backendStatus ?? consignment.status}
                    />
                    <ConsignmentDocuments
                      tripId={consignment.tripId ?? ''}
                      consignmentId={consignment.consignmentId}
                      orderId={order.orderId}
                      businessId={businessId}
                      buyerBusinessId={order.buyerId}
                      sellerBusinessId={consignment.supplierId}
                    />
                  </div>
                </details>
              ))}
            <LandedCost order={order} />
            <BusinessReviews
              businessId={order.buyerId}
              label={order.buyerBusinessName || vt('m6e4229b26595')}
            />
            {/* Accepted Contract Terms Presentation per PRD §4.10 Task 6 */}
            {order.contractTermsRef && (
              <Card className="shadow-earth-sm border border-[#15803D] bg-[#F6F9F7]">
                <CardHeader className="border-b border-[#D7E4DC] bg-[#F4F9F4] p-4 pb-2">
                  <CardTitle className="font-space flex items-center gap-2 text-sm font-bold tracking-wide text-[#15803D] uppercase">
                    <ShieldCheck className="h-4 w-4" />
                    {vt('ma92679999954')}{' '}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 p-4 font-mono text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#475D50]">
                      {vt('mdcb5ec3aa94d')}{' '}
                    </span>
                    <strong className="text-[#112218]">
                      {order.contractTermsRef}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#475D50]">
                      {vt('mdaf52b6e6da8')}{' '}
                    </span>
                    <strong className="text-[#15803D]">
                      {vt('m45fcde5fa179')}{' '}
                    </strong>
                  </div>
                  <p className="border-t border-[#D7E4DC] pt-1 text-[11px] text-[#526A5B]">
                    {vt('mcdbc0b36055b')} {BRAND_CONFIG.protocolName}
                    {vt('m9b57736c2bff')}{' '}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Progress Timeline */}
            <Card className="shadow-earth-sm border border-[#D7E4DC] bg-white">
              <CardHeader className="border-b border-[#D7E4DC] bg-[#F0F5F2] p-4 pb-2">
                <CardTitle className="font-space flex items-center gap-2 text-sm font-bold tracking-wide text-[#112218] uppercase">
                  <Clock className="h-4 w-4 text-[#165B33]" />
                  {vt('m928f25e77cbd')}{' '}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                <div className="relative space-y-4 pl-6 before:absolute before:top-2 before:bottom-2 before:left-2 before:w-0.5 before:bg-[#D7E4DC]">
                  {order.timeline.map((event, eIdx) => (
                    <div
                      key={event.id || eIdx}
                      className="relative space-y-0.5 font-mono text-xs"
                    >
                      <div
                        className={`absolute top-1 -left-6 h-2.5 w-2.5 rounded-full ring-4 ring-[#F0F5F2] ${
                          event.status === 'delivered'
                            ? 'bg-[#15803D]'
                            : event.status === 'issue_raised'
                              ? 'bg-[#DC2626]'
                              : 'bg-[#165B33]'
                        }`}
                      />
                      <div className="flex items-center justify-between">
                        <strong className="font-space text-[#112218]">
                          {event.title}
                        </strong>
                        <span className="text-[10px] text-[#526A5B]">
                          {new Date(event.timestamp).toLocaleTimeString(
                            vt('mcc1e1f612bb4'),
                            {
                              hour: '2-digit',
                              minute: '2-digit',
                            },
                          )}{' '}
                          •{' '}
                          {new Date(event.timestamp).toLocaleDateString(
                            vt('mcc1e1f612bb4'),
                            {
                              dateStyle: 'short',
                            },
                          )}
                        </span>
                      </div>
                      <p className="font-sans text-[11px] leading-relaxed text-[#475D50]">
                        {event.description}
                      </p>
                      {event.documentRef && (
                        <span className="inline-block rounded border border-[#D7E4DC] bg-[#F0F5F2] px-1.5 py-0.5 text-[10px] font-bold text-[#165B33]">
                          {vt('mb6b5802709d9')} {event.documentRef}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </details>
        </div>

        {/* Right Column: Financial overview */}
        <div id="order-payments" className="min-w-0 scroll-mt-24">
          <Card className="overflow-hidden rounded-xl border border-[#D7E4DC] bg-white shadow-sm">
            <CardHeader className="border-b border-[#D7E4DC] bg-[#F0F5F2] p-4">
              <CardTitle className="text-lg font-semibold text-[#112218]">
                {vt('mf5da0e83068c')}{' '}
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-4 p-4 text-sm">
              <OrderFinancials order={order} businessId={businessId} />
            </CardContent>

            <div className="space-y-2 p-4 pt-0">
              {isDelivered &&
                buyerFinancialView &&
                order.paymentSummary?.state === 'AVAILABLE' &&
                order.paymentSummary.balanceDueMinor !== null &&
                BigInt(order.paymentSummary.balanceDueMinor) > 0n &&
                !hasBalancePaid && (
                  <Button
                    onClick={handlePayBalance}
                    disabled={
                      payingBalance ||
                      orderQuery.isFetching ||
                      orderQuery.isError
                    }
                    className="shadow-stamp w-full bg-[#15803D] font-bold text-white hover:bg-[#166534]"
                  >
                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                    {payingBalance
                      ? vt('m97a605b6a260')
                      : vt('m86aabcf6096d', {
                          v0: formatPaymentMinor(
                            order.paymentSummary.balanceDueMinor,
                          ),
                        })}
                  </Button>
                )}

              {!isOrderBuyer && (
                <>
                  <OrderSummaryDialog
                    order={order}
                    businessId={businessId}
                    trigger={
                      <Button className="shadow-stamp w-full bg-[#15803D] font-mono text-xs font-bold text-white hover:bg-[#126B33]">
                        <FileText className="mr-1.5 h-3.5 w-3.5" />
                        {vt('m46bb669f4bac')}{' '}
                      </Button>
                    }
                  />

                  <Button
                    asChild
                    className="shadow-stamp w-full bg-[#165B33] font-bold hover:bg-[#104426]"
                  >
                    <Link
                      href={preserveOrdersView(
                        `/orders/${order.orderId}/fulfilment`,
                        returnTo,
                      )}
                    >
                      <FileCheck className="mr-1.5 h-3.5 w-3.5" />
                      {vt('mde6ca63b316c')}{' '}
                    </Link>
                  </Button>
                </>
              )}
              <SafeReorder
                orderId={order.orderId}
                buyerBusinessId={order.buyerId}
                label={vt('m1c4cbebbb306')}
              />

              <Button
                asChild
                variant="ghost"
                className="w-full font-mono text-xs text-[#475D50]"
              >
                <Link href={returnTo}>
                  <ArrowLeft className="mr-1 h-3 w-3" />{' '}
                  {vt('m2ea6c89b1b24')}{' '}
                </Link>
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
