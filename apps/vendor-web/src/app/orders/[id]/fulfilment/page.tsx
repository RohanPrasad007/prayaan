'use client';
import { useWorkflowPresentation } from '@/i18n/workflow-messages';

import { useOrderAnchor } from '@/features/orders/use-order-anchor';
import {
  cargoStage,
  orderStage,
  ordersBackPath,
  preserveOrdersView,
} from '@/features/orders/orders-list';
import { ConsignmentFulfilment } from '@/features/orders/components/consignment-fulfilment';

import React, { use, useEffect, useState } from 'react';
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
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

interface FulfilmentPageProps {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ returnTo?: string | string[] }>;
}

export default function FulfilmentPage({
  params,
  searchParams,
}: FulfilmentPageProps) {
  const returnTo = ordersBackPath(
    searchParams ? use(searchParams).returnTo : undefined,
  );
  const { id } = use(params);
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const businessId = activeBusinessId || user?.business?.id || '';
  return (
    <ScopedFulfilment
      key={`${user?.id ?? ''}:${businessId}:${id}`}
      id={id}
      returnTo={returnTo}
    />
  );
}
function ScopedFulfilment({ id, returnTo }: { id: string; returnTo: string }) {
  const workflowText = useWorkflowPresentation();
  const vt = useWorkflowMessages();
  const workflowError = useWorkflowError();
  const { user, status } = useAuth();
  const { activeBusinessId, activeWorkspace, hasCapability } = useWorkspace();
  const businessId = activeBusinessId || user?.business?.id || '';
  const [selection, setSelection] = useState('');
  useEffect(() => {
    const read = () => {
      try {
        const hash = decodeURIComponent(window.location.hash.slice(1));
        setSelection(hash.startsWith('cargo-') ? hash.slice(6) : '');
      } catch {
        setSelection('');
      }
    };
    read();
    window.addEventListener('hashchange', read);
    window.addEventListener('popstate', read);
    return () => {
      window.removeEventListener('hashchange', read);
      window.removeEventListener('popstate', read);
    };
  }, []);
  const orderQuery = useQuery({
    queryKey: vendorQueryKeys.order(user?.id ?? '', businessId, id),
    queryFn: () => orderService.getOrderById(id, businessId),
    enabled:
      status === 'authenticated' && Boolean(user?.id && businessId && id),
    refetchOnMount: 'always',
    refetchInterval: 30_000,
  });
  const order = orderQuery.data;
  useOrderAnchor(order?.orderId, 'cargo-');
  const loading = orderQuery.isPending && orderQuery.isFetching;
  const loadError = orderQuery.isError
    ? orderQuery.error instanceof Error
      ? orderQuery.error.message
      : vt('m36db5e9fdbab')
    : null;

  if (loading || status === 'loading') {
    return (
      <div className="container mx-auto max-w-5xl space-y-4 px-4 py-8">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (order) {
    const consignments = order.consignments.filter(
      (c) => businessId === order.buyerId || businessId === c.supplierId,
    );
    const selected = consignments.find((c) => c.consignmentId === selection);
    const orderHref = (cargoId?: string) =>
      preserveOrdersView(`/orders/${order.orderId}`, returnTo) +
      (cargoId ? `#consignment-${encodeURIComponent(cargoId)}` : '');
    const refresh = async () => {
      const result = await orderQuery.refetch();
      if (result.error) throw result.error;
      if (!result.data) throw Error('Current order could not be reloaded.');
    };
    return (
      <div className="container mx-auto max-w-6xl space-y-5 px-4 py-8 sm:px-6">
        {loadError && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive"
          >
            {workflowError(loadError)} {vt('mf6a6bf094cc6')}{' '}
            <button
              type="button"
              className="min-h-11 px-3 underline"
              onClick={() => void orderQuery.refetch()}
            >
              {vt('m942087cc2d41')}
            </button>
          </div>
        )}
        <Button asChild variant="outline" className="min-h-11">
          <Link href={orderHref(selected?.consignmentId)}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {vt('mf7f1ee7d515f')}
          </Link>
        </Button>
        <header className="space-y-3 rounded-xl border border-[#D7E4DC] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-2">
              <h1 className="text-2xl font-semibold break-words text-[#112218]">
                {vt('mb240257ab871')} {order.orderReference}
              </h1>
              <p className="text-sm text-[#475D50]">
                {businessId === order.buyerId
                  ? vt('me1fc2fe8ab65', {
                      v0: order.buyerBusinessName || 'your business',
                    })
                  : consignments.some((c) => c.supplierId === businessId)
                    ? vt('m12d503cd517b', {
                        v0: order.buyerBusinessName || 'Buyer',
                      })
                    : vt('m88717e2981b1')}{' '}
                · {consignments.length}{' '}
                {consignments.length === 1
                  ? vt('m580f3cccb40b')
                  : vt('m714ee6cfd80d')}{' '}
                {vt('mc3fb8f9ce14b')}{' '}
              </p>
              <span className="inline-flex rounded-full border border-[#D7E4DC] px-3 py-1 text-sm">
                {vt('m40d6ecf00dc3')} {workflowText(orderStage(order.status))}
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={orderQuery.isFetching}
              onClick={() => void orderQuery.refetch()}
            >
              {vt('m209c02d8fa66')}{' '}
            </Button>
          </div>
          <p className="text-sm text-[#475D50]">{vt('mcda65064f7ad')} </p>
          {orderQuery.isFetching && (
            <p role="status" className="text-sm">
              {vt('m18a544ffee7f')}{' '}
            </p>
          )}
        </header>
        {consignments.length > 1 && (
          <nav
            aria-label={vt('m10962ea51c03')}
            className="grid gap-2 sm:grid-cols-2"
          >
            {consignments.map((c, index) => (
              <Link
                key={c.consignmentId}
                href={`#cargo-${encodeURIComponent(c.consignmentId)}`}
                onClick={() => setSelection(c.consignmentId)}
                aria-current={
                  selected?.consignmentId === c.consignmentId
                    ? 'location'
                    : undefined
                }
                className="min-h-11 rounded-xl border border-[#D7E4DC] bg-white p-4 text-sm hover:bg-[#EAF4EE] focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <span className="font-semibold">
                  {vt('m52bfe584a5fc')} {index + 1} ·{' '}
                  {c.supplierName || vt('m01498fa31d5a')}
                </span>
                <span className="mt-1 block text-[#475D50]">
                  {c.destinationLocation || vt('m730f66958d23')} ·{' '}
                  {workflowText(cargoStage(c))}
                </span>
              </Link>
            ))}
          </nav>
        )}
        {!consignments.length && (
          <section className="rounded-xl border border-[#D7E4DC] bg-white p-5">
            <h2 className="font-semibold">{vt('m48f3972b41b6')}</h2>
            <p className="mt-2 text-sm text-[#475D50]">
              {vt('m44f5a68be937')}{' '}
            </p>
          </section>
        )}
        <div className="space-y-3">
          {consignments.map((consignment, index) => (
            <div
              id={`cargo-${consignment.consignmentId}`}
              key={`${user?.id}:${businessId}:${consignment.consignmentId}`}
              className="scroll-mt-24 space-y-4 rounded-xl border border-[#D7E4DC] bg-white p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D7E4DC] pb-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#475D50]">
                    {vt('m52bfe584a5fc')} {index + 1}
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-[#112218]">
                    {consignment.supplierName || vt('m01498fa31d5a')}
                  </h2>
                  <p className="mt-1 text-sm break-words text-[#475D50]">
                    {consignment.originLocation || vt('m4c16589ca6b9')} →{' '}
                    {consignment.destinationLocation || vt('m730f66958d23')}
                  </p>
                </div>
                <span className="rounded-full bg-[#EAF4EE] px-3 py-1 text-sm font-medium text-[#165B33]">
                  {vt('mddad51e3d7ec')} {workflowText(cargoStage(consignment))}
                </span>
              </div>
              <Button asChild variant="outline" className="min-h-11">
                <Link href={orderHref(consignment.consignmentId)}>
                  {vt('m5d3c0280608a')}{' '}
                </Link>
              </Button>
              {user?.id &&
                (businessId === consignment.supplierId ||
                  (cargoStage(consignment) !== 'Delivered' &&
                    (consignment.sellerDispatch ||
                      cargoStage(consignment) === 'Receipt pending'))) && (
                  <ConsignmentFulfilment
                    key={`fulfilment:${user.id}:${businessId}:${consignment.consignmentId}`}
                    pickupMode="link"
                    pickupReturnTo={returnTo}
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
              {businessId === order.buyerId &&
                cargoStage(consignment) === 'Delivered' && (
                  <p
                    role="status"
                    className="rounded-lg bg-[#EAF4EE] p-3 text-sm text-[#165B33]"
                  >
                    {vt('mdf1b2119d503')}{' '}
                  </p>
                )}
              <details className="rounded-lg border border-[#D7E4DC] p-3">
                <summary className="min-h-11 cursor-pointer py-3 font-medium">
                  {vt('m59fa47356a53')}{' '}
                </summary>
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
              </details>
              <details className="rounded-lg border border-[#D7E4DC] p-3">
                <summary className="min-h-11 cursor-pointer py-3 font-medium">
                  {vt('m24093f333798')}{' '}
                </summary>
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
              </details>
              <details className="rounded-lg border border-[#D7E4DC] p-3 text-sm">
                <summary className="min-h-11 cursor-pointer py-3 font-medium">
                  {vt('m5f896a00f3ae')}{' '}
                </summary>
                <p className="break-all">
                  {vt('m2027f9631869')} {consignment.consignmentId}
                </p>
                {consignment.tripRef && (
                  <p className="mt-2 break-all">
                    {vt('m9be178acd951')} {consignment.tripRef}
                  </p>
                )}
              </details>
            </div>
          ))}
        </div>
        {consignments.length > 0 && (
          <details className="rounded-xl border border-[#D7E4DC] bg-white p-4">
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">
              {vt('m5679b52a235d')}{' '}
            </summary>
            <OrderBank order={order} onSaved={refresh} />
          </details>
        )}
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-xl space-y-4 px-4 py-16 text-center">
      <h2 className="font-space text-2xl font-bold text-[#112218]">
        {loadError ? vt('m6c83c5001116') : vt('m08b62bea422a')}
      </h2>
      <p className="text-sm text-[#475D50]">
        {loadError || vt('m57ae302bd355', { v0: id })}
      </p>
      <div className="flex justify-center gap-3">
        {loadError && (
          <Button
            type="button"
            variant="outline"
            onClick={() => void orderQuery.refetch()}
          >
            {vt('m942087cc2d41')}
          </Button>
        )}
        <Button asChild className="shadow-stamp font-bold">
          <Link href={returnTo}>{vt('m3fa6f9d08f13')}</Link>
        </Button>
      </div>
    </div>
  );
}
