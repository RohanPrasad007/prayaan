'use client';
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
import { AggregateOrder, OrderStatus } from '@/types/order';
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
import { OrderStatusBadge } from '@/components/shared/order-status-badge';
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

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
}

function isOrderNotFound(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const response = error as { status?: unknown; statusCode?: unknown };
  return response.status === 404 || response.statusCode === 404;
}

function dockPhase(
  orderStatus: OrderStatus,
  consignmentStatus: OrderStatus | 'ready',
  isCargoReady?: boolean,
): 'awaiting' | 'ready' | 'picked_up' | 'delivered' | 'cancelled' {
  if (orderStatus === 'cancelled' || consignmentStatus === 'cancelled')
    return 'cancelled';
  if (orderStatus === 'delivered' || consignmentStatus === 'delivered')
    return 'delivered';
  if (
    consignmentStatus === 'in_transit' ||
    consignmentStatus === 'delivery_pending_confirmation'
  )
    return 'picked_up';
  if (
    isCargoReady ||
    consignmentStatus === 'ready' ||
    consignmentStatus === 'ready_for_dispatch'
  )
    return 'ready';
  return 'awaiting';
}

function dockLabel(phase: ReturnType<typeof dockPhase>): string {
  switch (phase) {
    case 'delivered':
      return '✓ Delivered';
    case 'picked_up':
      return '✓ Picked Up';
    case 'ready':
      return '✓ Staged & Ready for Carrier Pickup';
    case 'cancelled':
      return 'Cancelled';
    default:
      return 'Awaiting Warehouse Packaging';
  }
}

export default function OrderDetailPage({ params }: OrderDetailPageProps) {
  const { id } = use(params);
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  return (
    <ScopedOrderDetail
      key={`${status === 'authenticated' ? user?.id : ''}:${activeBusinessId || user?.business?.id || ''}:${id}`}
      id={id}
    />
  );
}
function ScopedOrderDetail({ id }: { id: string }) {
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
          err?.message ||
            'Could not confirm the simulation record; review current order state.',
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
          Could not load order
        </h2>
        <p className="text-sm text-[#475D50]">
          The order service is unavailable. Try again.
        </p>
        <Button onClick={() => void orderQuery.refetch()}>Retry</Button>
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
          Order Not Found
        </h2>
        <p className="text-sm text-[#475D50]">
          No wholesale order found with reference identifier &ldquo;{id}&rdquo;.
        </p>
        <Button asChild className="shadow-stamp font-bold">
          <Link href="/orders">View All Orders</Link>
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
  const isDelivered = order.status === 'delivered';

  return (
    <div className="container mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Breadcrumb Navigation */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 font-mono text-xs text-[#526A5B]"
        >
          <Link href="/" className="transition-colors hover:text-[#104426]">
            Dashboard
          </Link>
          <span>/</span>
          <Link
            href="/orders"
            className="transition-colors hover:text-[#104426]"
          >
            Orders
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
            className="h-8 border border-[#D7E4DC] font-mono text-xs font-bold"
          >
            <Link href="/orders">
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> All Orders
            </Link>
          </Button>

          <OrderSummaryDialog order={order} businessId={businessId} />

          <Button
            asChild
            size="sm"
            className="shadow-stamp h-8 bg-[#165B33] font-mono text-xs font-bold hover:bg-[#104426]"
          >
            <Link href={`/orders/${order.orderId}/fulfilment`}>
              <FileCheck className="mr-1 h-3.5 w-3.5" /> Delivery Progress
            </Link>
          </Button>
        </div>
      </div>

      {(order.status === 'placed' || order.status === 'confirmed') &&
        isOrderBuyer && (
          <CarrierQuotePanel
            orderId={order.orderId}
            buyerBusinessId={order.buyerId}
            consignmentIds={order.consignments
              .filter((consignment) => consignment.status !== 'cancelled')
              .map((consignment) => consignment.consignmentId)}
            onPaid={loadOrder}
          />
        )}

      <LandedCost order={order} />
      <BusinessReviews
        businessId={order.buyerId}
        label={order.buyerBusinessName || 'Buyer business'}
      />
      {/* Header Banner */}
      <div className="shadow-earth-sm space-y-3 rounded-lg border border-[#D7E4DC] bg-white p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-space text-xl font-bold text-[#112218] sm:text-2xl">
                {order.orderReference}
              </span>
              <OrderStatusBadge status={order.status} />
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
            <p className="font-mono text-xs text-[#475D50]">
              Aggregate wholesale procurement order with multi-supplier
              consignment allocation.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">
            <Button asChild variant="outline" size="sm">
              <Link href="/issues">Report order issue</Link>
            </Button>

            <SafeReorder
              orderId={order.orderId}
              buyerBusinessId={order.buyerId}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-[#D7E4DC] pt-2 font-mono text-xs text-[#475D50]">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-[#165B33]" />
            <span>
              Placed:{' '}
              {new Date(order.createdAt).toLocaleDateString('en-IN', {
                dateStyle: 'medium',
              })}
            </span>
          </div>
          <span>•</span>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
            <span>Buyer: {order.buyerBusinessName}</span>
          </div>
          <span>•</span>
          <div className="flex items-center gap-1.5">
            <Truck className="h-3.5 w-3.5 text-[#165B33]" />
            <span>Consignments: {order.consignments.length}</span>
          </div>
          <span>•</span>
          <Badge variant="demo" className="text-[10px]">
            {APP_CONFIG.simulatedPaymentDisclaimer}
          </Badge>
        </div>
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
                Demo Advance Recorded
              </AlertTitle>
              <AlertDescription className="text-xs text-[#112218]">
                ₹{advanceRecord.amount.toLocaleString()} (
                {advanceRecord.method.toUpperCase()}) recorded for this order.
                No real money moved. Ref:{' '}
                <strong>{advanceRecord.transactionReference}</strong>.
              </AlertDescription>
            </div>
            <Badge
              variant="outline"
              className="shrink-0 self-start border-[#15803D] bg-white font-mono text-[10px] text-[#15803D] sm:self-center"
            >
              Simulation Only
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
                Demo Balance Recorded
              </AlertTitle>
              <AlertDescription className="text-xs text-[#112218]">
                ₹{order.balancePaymentRecord?.amount.toLocaleString()} recorded
                after confirmed delivery. No real money moved.
              </AlertDescription>
            </div>
            <Badge
              variant="outline"
              className="shrink-0 self-start border-[#15803D] bg-white font-mono text-[10px] text-[#15803D] sm:self-center"
            >
              Simulation Only
            </Badge>
          </div>
        </Alert>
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
        <SplitDeliveryPanel
          order={order}
          userId={user.id}
          businessId={businessId}
          onSaved={async () => {
            const result = await orderQuery.refetch();
            if (result.error) throw result.error;
          }}
        />
      )}
      {/* Active Order Corridor Map Presentation */}
      <ConsignmentTransport order={order} />

      {/* Two-Column Details */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        {/* Left Column: Consignments & Timeline */}
        <div className="space-y-6 lg:col-span-2">
          {/* Supplier Consignments */}
          <div className="space-y-4">
            <h3 className="font-space flex items-center justify-between text-base font-bold tracking-wide text-[#112218] uppercase">
              <span>Consignment Allocations ({order.consignments.length})</span>
              <span className="font-mono text-xs font-normal text-[#526A5B] lowercase">
                multi-supplier corridor breakdown
              </span>
            </h3>

            {order.consignments.map((consignment, idx) => (
              <Card
                key={consignment.consignmentId}
                className="shadow-earth-sm overflow-hidden border border-[#D7E4DC] bg-white"
              >
                <CardHeader className="flex flex-col justify-between gap-2 border-b border-[#D7E4DC] bg-[#F0F5F2] p-4 pb-2 sm:flex-row sm:items-center">
                  <div>
                    <span className="font-mono text-[10px] font-bold text-[#165B33] uppercase">
                      Consignment {idx + 1}
                    </span>
                    <h4 className="font-space flex items-center gap-1.5 text-sm font-bold text-[#112218]">
                      <ShieldCheck className="h-4 w-4 text-[#15803D]" />
                      {consignment.supplierName}
                    </h4>
                    <Link
                      className="text-sm underline"
                      href={`/operations/address-changes?consignmentId=${encodeURIComponent(consignment.consignmentId)}`}
                    >
                      Review or correct booked gate
                    </Link>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-xs text-[#475D50]">
                    <MapPin className="h-3.5 w-3.5 text-[#165B33]" />
                    <span>{consignment.originLocation}</span>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 p-4 font-mono text-xs">
                  {consignment.estimatedDeliveryAt && (
                    <p>
                      Estimated delivery:{' '}
                      {new Date(consignment.estimatedDeliveryAt).toLocaleString(
                        'en-IN',
                      )}{' '}
                      · updated for the current route; not guaranteed
                    </p>
                  )}
                  <ConsignmentAssignment
                    cargo={consignment}
                    refreshing={orderQuery.isFetching}
                    onRefresh={() => {
                      void orderQuery.refetch();
                    }}
                  />

                  {/* Consignment Items */}
                  <div className="space-y-1.5">
                    {consignment.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between border-b border-dashed border-[#D7E4DC] py-1 text-[#475D50]"
                      >
                        <div>
                          <span className="font-bold text-[#112218]">
                            {item.productTitle}
                          </span>
                          <SaleUnitDetails
                            unit={item.unit}
                            unitsPerPack={item.unitsPerPackSnapshot}
                            quantity={item.quantityText ?? item.quantity}
                            historical
                          />
                          <span className="ml-2 text-[11px] text-[#526A5B]">
                            ({item.quantity} {item.unit} @ ₹
                            {(item.pricePerUnit ?? 0).toLocaleString()})
                          </span>
                        </div>
                        <span className="num-tabular font-bold text-[#112218]">
                          ₹{(item.subtotal ?? 0).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Financial subtotal */}
                  <div className="space-y-1 pt-1">
                    <div className="flex justify-between text-[#475D50]">
                      <span>Goods Subtotal:</span>
                      <span className="num-tabular font-bold">
                        ₹{(consignment.goodsSubtotal ?? 0).toLocaleString()}
                      </span>
                    </div>
                    <p>
                      {freightLabel(
                        normalizeFreightView(
                          consignment.freightView,
                          isOrderBuyer ? 'BUYER_ORDER' : 'SELLER_GOODS',
                        ),
                      )}
                    </p>
                    {isOrderBuyer && (
                      <div className="flex justify-between border-t border-[#D7E4DC] pt-1 font-bold text-[#112218]">
                        <span>Accepted consignment total:</span>
                        <span>
                          {consignment.freightView?.state === 'ACCEPTED' &&
                          consignment.consignmentTotalMinor != null
                            ? formatPaymentMinor(
                                String(consignment.consignmentTotalMinor),
                              )
                            : 'Unavailable'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Seller Cargo Readiness Action */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D7E4DC] pt-2">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-[#526A5B] uppercase">
                          Loading Bay Staging:
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                            ['ready', 'picked_up', 'delivered'].includes(
                              dockPhase(
                                order.status,
                                consignment.status,
                                consignment.isCargoReady,
                              ),
                            )
                              ? 'border border-[#15803D] bg-[#F4F9F4] text-[#15803D]'
                              : 'border border-amber-600 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {dockLabel(
                            dockPhase(
                              order.status,
                              consignment.status,
                              consignment.isCargoReady,
                            ),
                          )}
                        </span>
                      </div>
                      <span className="text-[10px] text-[#526A5B]">
                        {isSellerForConsignment(consignment.supplierId)
                          ? 'Review packing and explicitly stage cargo below. Driver pickup PIN requires fresh freight and assignment checks.'
                          : 'The supplier is preparing and packaging this consignment at the origin loading dock for carrier pickup.'}
                      </span>
                    </div>
                  </div>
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
                  <BusinessReviews
                    businessId={consignment.supplierId}
                    label={consignment.supplierName || 'Seller business'}
                  />
                  {(isOrderBuyer ||
                    isSellerForConsignment(consignment.supplierId)) && (
                    <>
                      <ConsignmentWeight
                        consignmentId={consignment.consignmentId}
                        businessId={businessId}
                        buyerBusinessId={order.buyerId}
                        sellerBusinessId={consignment.supplierId}
                        status={consignment.backendStatus ?? consignment.status}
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
          {/* Accepted Contract Terms Presentation per PRD §4.10 Task 6 */}
          {order.contractTermsRef && (
            <Card className="shadow-earth-sm border border-[#15803D] bg-[#F6F9F7]">
              <CardHeader className="border-b border-[#D7E4DC] bg-[#F4F9F4] p-4 pb-2">
                <CardTitle className="font-space flex items-center gap-2 text-sm font-bold tracking-wide text-[#15803D] uppercase">
                  <ShieldCheck className="h-4 w-4" />
                  Contracted Commercial Terms Version
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 p-4 font-mono text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#475D50]">
                    Contract Version Reference:
                  </span>
                  <strong className="text-[#112218]">
                    {order.contractTermsRef}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#475D50]">
                    Agreed Advance Protocol:
                  </span>
                  <strong className="text-[#15803D]">
                    Recorded order schedule is separate from direct-bank
                    full-credit release. Review current amounts and accepted
                    terms.
                  </strong>
                </div>
                <p className="border-t border-[#D7E4DC] pt-1 text-[11px] text-[#526A5B]">
                  Commercial reference under {BRAND_CONFIG.protocolName}. This
                  display does not establish bank settlement, escrow or
                  government verification.
                </p>
              </CardContent>
            </Card>
          )}

          {/* Progress Timeline */}
          <Card className="shadow-earth-sm border border-[#D7E4DC] bg-white">
            <CardHeader className="border-b border-[#D7E4DC] bg-[#F0F5F2] p-4 pb-2">
              <CardTitle className="font-space flex items-center gap-2 text-sm font-bold tracking-wide text-[#112218] uppercase">
                <Clock className="h-4 w-4 text-[#165B33]" />
                Consignment Milestones &amp; Dispatch Timeline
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
                        {new Date(event.timestamp).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        •{' '}
                        {new Date(event.timestamp).toLocaleDateString('en-IN', {
                          dateStyle: 'short',
                        })}
                      </span>
                    </div>
                    <p className="font-sans text-[11px] leading-relaxed text-[#475D50]">
                      {event.description}
                    </p>
                    {event.documentRef && (
                      <span className="inline-block rounded border border-[#D7E4DC] bg-[#F0F5F2] px-1.5 py-0.5 text-[10px] font-bold text-[#165B33]">
                        Doc Ref: {event.documentRef}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Financial overview */}
        <div>
          <Card className="shadow-earth sticky top-24 overflow-hidden border border-[#165B33] bg-white">
            <CardHeader className="border-b-2 border-[#D7E4DC] bg-[#F0F5F2] p-4 pb-3">
              <CardTitle className="font-space text-base font-bold tracking-wide text-[#112218] uppercase">
                Financial overview
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-3 p-4 font-mono text-xs">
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
                      ? 'Recording simulation...'
                      : `Record simulated balance ${formatPaymentMinor(order.paymentSummary.balanceDueMinor)}`}
                  </Button>
                )}

              <OrderSummaryDialog
                order={order}
                businessId={businessId}
                trigger={
                  <Button className="shadow-stamp w-full bg-[#15803D] font-mono text-xs font-bold text-white hover:bg-[#126B33]">
                    <FileText className="mr-1.5 h-3.5 w-3.5" />
                    Order Summary
                  </Button>
                }
              />

              <Button
                asChild
                className="shadow-stamp w-full bg-[#165B33] font-bold hover:bg-[#104426]"
              >
                <Link href={`/orders/${order.orderId}/fulfilment`}>
                  <FileCheck className="mr-1.5 h-3.5 w-3.5" />
                  Delivery Progress
                </Link>
              </Button>

              <SafeReorder
                orderId={order.orderId}
                buyerBusinessId={order.buyerId}
                label="Review entire order reorder"
              />

              <Button
                asChild
                variant="ghost"
                className="w-full font-mono text-xs text-[#475D50]"
              >
                <Link href="/orders">
                  <ArrowLeft className="mr-1 h-3 w-3" /> Back to Orders
                  Directory
                </Link>
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
