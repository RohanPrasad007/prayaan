'use client';
import { ConsignmentFulfilment } from '@/features/orders/components/consignment-fulfilment';

import React, { use } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { orderService } from '@/services';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@vt/ui/components/skeleton';
import { ConsignmentDocuments } from '@/features/documents/consignment-documents';
import { ConsignmentContacts } from '@/features/contacts/consignment-contacts';
import { ConsignmentEway } from '@/features/eway/consignment-eway';
import { OrderBank } from '@/features/direct-bank/order-bank';

interface FulfilmentPageProps {
  params: Promise<{ id: string }>;
}

export default function FulfilmentPage({ params }: FulfilmentPageProps) {
  const { id } = use(params);
  const { user, status } = useAuth();
  const { activeBusinessId, activeWorkspace, hasCapability } = useWorkspace();
  const businessId = activeBusinessId || user?.business?.id || '';
  const orderQuery = useQuery({
    queryKey: vendorQueryKeys.order(user?.id ?? '', businessId, id),
    queryFn: () => orderService.getOrderById(id, businessId),
    enabled:
      status === 'authenticated' && Boolean(user?.id && businessId && id),
    refetchOnMount: 'always',
    refetchInterval: 30_000,
  });
  const order = orderQuery.data;
  const loading = orderQuery.isPending && orderQuery.isFetching;
  const loadError = orderQuery.isError
    ? orderQuery.error instanceof Error
      ? orderQuery.error.message
      : 'Could not load delivery progress.'
    : null;

  if (loading) {
    return (
      <div className="container mx-auto max-w-5xl space-y-4 px-4 py-8">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (order) {
    return (
      <div className="container mx-auto max-w-5xl space-y-5 px-4 py-8 sm:px-6">
        {loadError && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive"
          >
            {loadError} The last confirmed delivery progress is still shown.{' '}
            <button
              type="button"
              className="underline"
              onClick={() => void orderQuery.refetch()}
            >
              Retry
            </button>
          </div>
        )}
        <Button asChild variant="outline" size="sm">
          <Link href={`/orders/${order.orderId}`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Order details
          </Link>
        </Button>
        <div>
          <h1 className="font-space text-2xl font-bold text-[#112218]">
            Delivery progress · {order.orderReference}
          </h1>
          <p className="text-sm text-[#475D50]">
            Seller staging, carrier pickup and seller-managed delivery from
            confirmed API state.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={orderQuery.isFetching}
          onClick={() => void orderQuery.refetch()}
        >
          Refresh fulfilment state
        </Button>
        <OrderBank
          order={order}
          onSaved={async () => {
            const result = await orderQuery.refetch();
            if (result.error) throw result.error;
            if (!result.data)
              throw Error('Current order release readback is unavailable.');
          }}
        />
        <div className="space-y-3">
          {order.consignments
            .filter(
              (c) =>
                businessId === order.buyerId || businessId === c.supplierId,
            )
            .map((consignment) => (
              <div
                id={`cargo-${consignment.consignmentId}`}
                key={consignment.consignmentId}
                className="rounded-lg border bg-white p-5"
              >
                <h2 className="font-semibold text-[#112218]">
                  {consignment.supplierName}
                </h2>
                <p className="text-sm text-[#475D50]">
                  Status: {consignment.status.replaceAll('_', ' ')}
                </p>
                <p className="text-sm text-[#475D50]">
                  {consignment.originLocation} →{' '}
                  {consignment.destinationLocation}
                </p>
                {consignment.tripRef && (
                  <p className="text-sm text-[#475D50]">
                    Trip: {consignment.tripRef}
                  </p>
                )}
                {user?.id && (
                  <ConsignmentFulfilment
                    key={`fulfilment:${user.id}:${businessId}:${consignment.consignmentId}`}
                    pickupMode="link"
                    order={order}
                    cargo={consignment}
                    userId={user.id}
                    businessId={businessId}
                    workspace={activeWorkspace}
                    canSell={hasCapability('SELLER')}
                    canBuy={hasCapability('BUYER')}
                    readValid={!orderQuery.isError && !orderQuery.isFetching}
                    onSaved={async () => {
                      const result = await orderQuery.refetch();
                      if (result.error) throw result.error;
                      if (!result.data)
                        throw new Error('Current order could not be reloaded.');
                    }}
                  />
                )}
                <ConsignmentContacts
                  order={order}
                  cargo={consignment}
                  readValid={!orderQuery.isError && !orderQuery.isFetching}
                  onSaved={async () => {
                    const result = await orderQuery.refetch();
                    if (result.error) throw result.error;
                    if (!result.data)
                      throw Error(
                        'Current shipment contact readback is unavailable.',
                      );
                  }}
                />
                <ConsignmentEway
                  consignmentId={consignment.consignmentId}
                  sellerBusinessId={consignment.supplierId}
                  buyerBusinessId={order.buyerId}
                  status={consignment.backendStatus ?? consignment.status}
                />
                {consignment.tripId &&
                  (businessId === order.buyerId ||
                    businessId === consignment.supplierId) &&
                  user?.id && (
                    <ConsignmentDocuments
                      key={`${user.id}:${businessId}:${consignment.consignmentId}`}
                      tripId={consignment.tripId}
                      consignmentId={consignment.consignmentId}
                      orderId={order.orderId}
                      buyerBusinessId={order.buyerId}
                      sellerBusinessId={consignment.supplierId}
                      businessId={businessId}
                    />
                  )}
              </div>
            ))}
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-xl space-y-4 px-4 py-16 text-center">
      <h2 className="font-space text-2xl font-bold text-[#112218]">
        {loadError ? 'Delivery progress unavailable' : 'Order Not Found'}
      </h2>
      <p className="text-sm text-[#475D50]">
        {loadError || `No order found for “${id}”.`}
      </p>
      <div className="flex justify-center gap-3">
        {loadError && (
          <Button
            type="button"
            variant="outline"
            onClick={() => void orderQuery.refetch()}
          >
            Retry
          </Button>
        )}
        <Button asChild className="shadow-stamp font-bold">
          <Link href="/orders">Back to Orders</Link>
        </Button>
      </div>
    </div>
  );
}
