'use client';

import React, { useState, use } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FileText,
  ArrowLeft,
  Calendar,
  MapPin,
  Clock,
  ShieldCheck,
  Award,
  Users,
  CheckCircle2,
} from 'lucide-react';
import { negotiationService } from '@/services';
import { vendorPublicEnv } from '@/env/client';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { NegotiatedOrderCheckout } from '@/features/checkout/components/negotiated-order-checkout';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Skeleton } from '@vt/ui/components/skeleton';
import { BidComparisonMatrix } from '@/features/rfq/components/bid-comparison-matrix';
import { SubmitBidDialog } from '@/features/rfq/components/submit-bid-dialog';
import { TradeMandiReference } from '@/features/catalogue/components/trade-mandi-reference';
import {
  useWorkflowError,
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

interface RFQDetailPageProps {
  params: Promise<{ id: string }>;
}

export default function RFQDetailPage({ params }: RFQDetailPageProps) {
  const workflowError = useWorkflowError();

  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

  const { id } = use(params);
  const queryClient = useQueryClient();
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const businessId = activeBusinessId || user?.business?.id || '';
  const key = vendorQueryKeys.rfq(user?.id ?? '', businessId, id);
  const rfqQuery = useQuery({
    queryKey: key,
    queryFn: () => negotiationService.getRFQById(id),
    enabled: status === 'authenticated' && Boolean(user?.id && businessId),
    refetchOnMount: 'always',
    retry: false,
  });
  const [agreementOpen, setAgreementOpen] = useState(false);
  const acceptBid = useMutation({
    mutationFn: (bidId: string) => negotiationService.acceptQuote(id, bidId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: key }),
        queryClient.invalidateQueries({
          queryKey: vendorQueryKeys.rfqs(user?.id ?? '', businessId),
        }),
      ]);
    },
  });

  if (status === 'authenticated' && !businessId) {
    return (
      <p role="alert" className="container mx-auto px-4 py-8">
        {vt('mb1688ecc937b')}
      </p>
    );
  }
  if (status === 'unauthenticated' || status === 'expired') {
    return (
      <p className="container mx-auto px-4 py-8">
        {vt('m2e2c51f28e0b')}{' '}
        <Link href="/login" className="underline">
          {vt('m27a0d553bf29')}
        </Link>
      </p>
    );
  }
  if (rfqQuery.isPending) {
    return (
      <div className="container mx-auto max-w-5xl space-y-4 px-4 py-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const notFound =
    rfqQuery.error &&
    typeof rfqQuery.error === 'object' &&
    'status' in rfqQuery.error &&
    rfqQuery.error.status === 404;
  if (!rfqQuery.data) {
    return (
      <div className="container mx-auto max-w-xl space-y-4 px-4 py-16 text-center">
        <h2 className="font-space text-2xl font-bold text-[#112218]">
          {rfqQuery.isError && !notFound
            ? vt('m0078adb4d886')
            : vt('m6bd749ce64ff')}
        </h2>
        <p className="text-sm text-[#475D50]">
          {rfqQuery.isError && !notFound ? (
            workflowError(rfqQuery.error)
          ) : (
            <>
              {vt('m4635027e94d7')}
              {id}
              {vt('m4039b0b4c28a')}
            </>
          )}
        </p>
        {rfqQuery.isError && !notFound && (
          <Button onClick={() => void rfqQuery.refetch()}>
            {vt('m942087cc2d41')}
          </Button>
        )}
        <Button asChild className="shadow-stamp font-bold">
          <Link href="/rfqs">{vt('m9b5a007ff140')}</Link>
        </Button>
      </div>
    );
  }

  const rfq = rfqQuery.data;
  const isAwarded = rfq.status === 'awarded';
  const isOpen = rfq.status === 'open';
  const isBuyer = rfq.buyerId === businessId;

  return (
    <div className="container mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {rfqQuery.isError && (
        <p role="alert" className="text-sm text-red-700">
          {vt('md141c4cd3d0e')} {workflowError(rfqQuery.error)}
        </p>
      )}
      {acceptBid.isError && (
        <p role="alert" className="text-sm text-red-700">
          {vt('m888491b36866')} {workflowError(acceptBid.error)}
        </p>
      )}
      {/* Breadcrumb Navigation */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <nav
          aria-label={vt('m2bd873d6c734')}
          className="flex items-center gap-2 font-mono text-xs text-[#526A5B]"
        >
          <Link href="/" className="transition-colors hover:text-[#104426]">
            {vt('m67b696468610')}
          </Link>
          <span>/</span>
          <Link href="/rfqs" className="transition-colors hover:text-[#104426]">
            {vt('m4c591b286c7e')}
          </Link>
          <span>/</span>
          <span className="font-bold text-[#112218]">{rfq.id}</span>
        </nav>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-8 self-start border border-[#D7E4DC] font-mono text-xs font-bold sm:self-auto"
        >
          <Link href="/rfqs">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> {vt('m71ed9c3f333f')}
          </Link>
        </Button>
      </div>

      {(rfq.items?.length ?? 0) <= 1 && (
        <TradeMandiReference
          contextId={rfq.id}
          lotId={rfq.referenceLotId}
          unit={rfq.unit}
        />
      )}
      {/* RFQ Header Card */}
      <div className="shadow-earth-sm space-y-4 rounded-lg border border-[#D7E4DC] bg-white p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <span className="font-mono text-xs font-bold tracking-wider text-[#165B33] uppercase">
                {vt('mdc29d44dffc3')} {rfq.id}
              </span>
              <Badge
                variant={
                  isAwarded ? 'outline' : isOpen ? 'default' : 'secondary'
                }
                className="font-mono text-xs font-bold uppercase"
              >
                {isAwarded
                  ? vt('m2a70b0b82afb')
                  : isOpen
                    ? vt('mdfca34c8b56a')
                    : rfq.status.replaceAll('_', ' ')}
              </Badge>
            </div>
            <h1 className="font-space text-2xl font-bold text-[#112218] sm:text-3xl">
              {rfq.commodity} {rfq.variety ? `(${rfq.variety})` : ''}
            </h1>
          </div>

          {/* Action to submit a quotation if open */}
          <div className="shrink-0">
            {!isBuyer && (
              <SubmitBidDialog
                rfq={rfq}
                onBidSubmitted={() => {
                  void queryClient.invalidateQueries({ queryKey: key });
                }}
              />
            )}
          </div>
        </div>

        {/* Specifications Grid */}
        <div className="grid grid-cols-2 gap-3 border-t border-[#D7E4DC] pt-2 font-mono text-xs sm:grid-cols-4">
          <div className="rounded border border-[#D7E4DC] bg-[#F0F5F2] p-2.5">
            <span className="block text-[10px] text-[#526A5B] uppercase">
              {(rfq.items?.length ?? 0) > 1
                ? vt('md595f7533e1a')
                : vt('m1636e6015d90')}
            </span>
            <strong className="num-tabular text-base text-[#112218]">
              {(rfq.items?.length ?? 0) > 1
                ? vt('mcedbcc48d25f', { v0: rfq.items!.length })
                : `${rfq.targetQuantity} ${rfq.unit}`}
            </strong>
          </div>

          <div className="rounded border border-[#D7E4DC] bg-[#F0F5F2] p-2.5">
            <span className="block text-[10px] text-[#526A5B] uppercase">
              {vt('ma26a2b522508')}
            </span>
            <strong className="num-tabular text-base text-[#104426]">
              {rfq.bids.length} {vt('m64900440a8c9')}
            </strong>
          </div>

          <div className="rounded border border-[#D7E4DC] bg-[#F0F5F2] p-2.5">
            <span className="block text-[10px] text-[#526A5B] uppercase">
              {vt('me59db4f98363')}
            </span>
            <strong className="text-xs text-[#112218]">
              {new Date(rfq.submissionDeadline).toLocaleDateString(
                workflowLocale,
                {
                  dateStyle: 'medium',
                },
              )}
            </strong>
          </div>

          <div className="rounded border border-[#D7E4DC] bg-[#F0F5F2] p-2.5">
            <span className="block text-[10px] text-[#526A5B] uppercase">
              {vt('m47af26f13f27')}
            </span>
            <strong className="text-xs text-[#112218]">
              {rfq.targetFulfillmentDate
                ? new Date(rfq.targetFulfillmentDate).toLocaleDateString(
                    workflowLocale,
                    { dateStyle: 'medium' },
                  )
                : vt('mdc12bec5d71f')}
            </strong>
          </div>
        </div>

        <div className="space-y-1 pt-1 font-mono text-xs text-[#475D50]">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#165B33]" />
            <span>
              {vt('m0c109e62332e')} <strong>{rfq.deliveryDestination}</strong>
            </span>
          </div>
          {rfq.preferredTerms && (
            <p className="pl-5 text-[11px] text-[#526A5B] italic">
              {vt('mca67b60da590')}
              {rfq.preferredTerms}
              {vt('md1fc8381e22d')}
            </p>
          )}
        </div>
      </div>

      {rfq.items && (
        <section
          aria-label={vt('m07b34f7b8f24')}
          className="space-y-3 rounded border bg-white p-4"
        >
          <h2 className="font-semibold">{vt('m6a861867e8ac')}</h2>
          {rfq.items.map((item) => (
            <div key={item.id} className="border-b py-2">
              <h3 className="font-semibold">
                {item.title}
                {item.variety ? ` · ${item.variety}` : ''}
              </h3>
              <p>
                {item.quantity} {item.unit}
              </p>
              {(rfq.items?.length ?? 0) > 1 && (
                <TradeMandiReference
                  contextId={`${rfq.id}:${item.id}`}
                  lotId={item.lotId}
                  unit={item.unit}
                />
              )}
              {Object.entries(item.specifications || {})
                .filter(
                  ([key, value]) =>
                    !['variety', 'deliveryGate'].includes(key) && value != null,
                )
                .map(([key, value]) => (
                  <p key={key} className="text-sm break-words">
                    {key.replace(/([a-z])([A-Z])/g, '$1 $2')}:{' '}
                    {typeof value === 'object'
                      ? JSON.stringify(value)
                      : String(value)}
                  </p>
                ))}
            </div>
          ))}
        </section>
      )}
      {/* Side-by-Side Quote Comparison Matrix */}
      {isBuyer && isAwarded && rfq.canConvertToOrder && (
        <NegotiatedOrderCheckout
          agreementId={id}
          businessId={businessId}
          open={agreementOpen}
          onOpenChange={setAgreementOpen}
        />
      )}
      <div className="space-y-3">
        <h3 className="font-space text-base font-bold tracking-wide text-[#112218] uppercase">
          {vt('m0194a72deaa2')}
        </h3>

        <BidComparisonMatrix
          rfq={rfq}
          onAcceptBid={
            isBuyer
              ? (bidId) => {
                  acceptBid.mutate(bidId);
                }
              : undefined
          }
          onConvertToCart={(bidId) => {
            if (isBuyer && rfq.canConvertToOrder && rfq.awardedBidId === bidId)
              setAgreementOpen(true);
          }}
          canAward={isBuyer && !rfqQuery.isError && !rfqQuery.isFetching}
          acceptingBidId={acceptBid.isPending ? acceptBid.variables : null}
          convertingBidId={agreementOpen ? (rfq.awardedBidId ?? null) : null}
        />
      </div>
    </div>
  );
}
