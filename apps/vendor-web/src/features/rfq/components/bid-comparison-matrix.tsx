'use client';
import { useWorkflowCounts } from '@vt/i18n/react';

import React from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Award,
  ShoppingCart,
  MapPin,
  Clock,
  ArrowRight,
  Info,
} from 'lucide-react';
import { RequestForQuote, RFQBid } from '@/types/negotiation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { MultiItemComparison } from './multi-item-comparison';
import {
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

interface BidComparisonMatrixProps {
  rfq: RequestForQuote;
  canAward?: boolean;
  onAcceptBid?: (bidId: string) => void;
  onConvertToCart: (bidId: string) => void;
  onAcceptQuote?: (quoteId: string) => void;
  acceptingBidId?: string | null;
  convertingBidId?: string | null;
  acceptingQuoteId?: string | null;
}

export function BidComparisonMatrix({
  rfq,
  canAward = true,
  onAcceptBid,
  onConvertToCart,
  onAcceptQuote,
  acceptingBidId,
  convertingBidId,
  acceptingQuoteId,
}: BidComparisonMatrixProps) {
  const workflowLocale = useWorkflowLocale();

  const workflowCount = useWorkflowCounts();

  const vt = useWorkflowMessages();

  const handleAccept = (id: string) => {
    if (onAcceptQuote) onAcceptQuote(id);
    else if (onAcceptBid) onAcceptBid(id);
  };
  const isAccepting = (id: string) =>
    acceptingQuoteId === id || acceptingBidId === id;

  if ((rfq.items?.length ?? 0) > 1)
    return (
      <MultiItemComparison
        rfq={rfq}
        canAward={canAward}
        onAccept={handleAccept}
        onConvert={onConvertToCart}
        acceptingId={acceptingQuoteId || acceptingBidId}
      />
    );

  if (rfq.bids.length === 0) {
    return (
      <div className="space-y-2 rounded-lg border border-dashed border-[#D7E4DC] bg-white p-8 text-center">
        <Clock className="mx-auto h-8 w-8 text-[#165B33] opacity-75" />
        <h4 className="font-space text-sm font-bold text-[#112218]">
          {vt('mda13df600600')}
        </h4>
        <p className="mx-auto max-w-md font-sans text-xs text-[#475D50]">
          {vt('me595ee36b4f4')}{' '}
          <strong>
            {rfq.targetQuantity} {rfq.unit}
          </strong>{' '}
          {vt('m2f0a3aac9588')}
        </p>
      </div>
    );
  }

  // Find lowest price among directly comparable quotes
  const comparableBids = rfq.bids.filter((b) => b.isDirectlyComparable);
  const lowestComparablePrice =
    comparableBids.length > 0
      ? Math.min(...comparableBids.map((b) => b.offeredPricePerUnit))
      : null;

  return (
    <div className="space-y-4">
      {/* Comparability Explanation Note */}
      <div className="flex flex-col justify-between gap-2 rounded-lg border border-[#D7E4DC] bg-[#F0F5F2] p-3 font-mono text-xs sm:flex-row sm:items-center">
        <div className="flex items-center gap-1.5 text-[#475D50]">
          <Info className="h-4 w-4 shrink-0 text-[#165B33]" />
          <span>
            {vt('mb0f5721950e1')} <strong>{vt('mf783f9030536')}</strong>.
          </span>
        </div>
        <span className="text-[11px] text-[#526A5B]">
          {workflowCount('submittedQuotes', rfq.bids.length)}
        </span>
      </div>

      {/* Comparison Table */}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="font-mono text-xs font-bold text-[#526A5B] uppercase">
              {vt('mf39cc7309b28')}
            </TableHead>
            <TableHead className="font-mono text-xs font-bold text-[#526A5B] uppercase">
              {vt('mf41d42113e81')}
            </TableHead>
            <TableHead className="font-mono text-xs font-bold text-[#526A5B] uppercase">
              {vt('me50b6849f85a')}
            </TableHead>
            <TableHead className="font-mono text-xs font-bold text-[#526A5B] uppercase">
              {vt('m9b3ea371332b')}
            </TableHead>
            <TableHead className="text-right font-mono text-xs font-bold text-[#526A5B] uppercase">
              {vt('m47ca59d1039b')}
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {rfq.bids.map((bid) => {
            const isAwarded =
              bid.status === 'accepted' || rfq.awardedBidId === bid.id;
            const isRejected = bid.status === 'rejected';
            const isLowest =
              bid.isDirectlyComparable &&
              bid.offeredPricePerUnit === lowestComparablePrice;
            const commercialSubtotal =
              bid.offeredPricePerUnit * bid.offeredQuantity;

            return (
              <TableRow
                key={bid.id}
                className={`font-mono text-xs transition-colors ${
                  isAwarded
                    ? 'bg-[#F4F9F4] hover:bg-[#F4F9F4]'
                    : 'hover:bg-[#F0F5F2]/60'
                }`}
              >
                {/* Supplier & Mandi */}
                <TableCell className="py-3 align-top">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
                      <strong className="font-space text-sm text-[#112218]">
                        {bid.sellerBusinessName}
                      </strong>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-[#475D50]">
                      <MapPin className="h-3 w-3 text-[#165B33]" />
                      <span>{bid.originLocation}</span>
                    </div>
                    {bid.notes && (
                      <p className="font-sans text-[11px] text-[#526A5B] italic">
                        {vt('mc2dcdc8db2cd')}
                        {bid.notes}
                        {vt('md1fc8381e22d')}
                      </p>
                    )}
                  </div>
                </TableCell>

                {/* Offered Price */}
                <TableCell className="py-3 align-top">
                  <div className="space-y-0.5">
                    <div className="flex items-baseline gap-1">
                      <span className="font-space num-tabular text-base font-bold text-[#112218]">
                        ₹
                        {bid.offeredPricePerUnit.toLocaleString(workflowLocale)}
                      </span>
                      <span className="text-[10px] text-[#475D50]">
                        / {bid.unit}
                      </span>
                    </div>
                    {isLowest && (
                      <Badge
                        variant="outline"
                        className="border-[#15803D] bg-white font-mono text-[9px] text-[#15803D]"
                      >
                        {vt('ma7f008d790d2')}
                      </Badge>
                    )}
                  </div>
                </TableCell>

                {/* Volume & Comparability Flag */}
                <TableCell className="py-3 align-top">
                  <div className="space-y-1">
                    <div className="font-bold text-[#112218]">
                      {bid.offeredQuantity} {vt('m28391d3bc64e')}{' '}
                      {rfq.targetQuantity} {bid.unit}
                    </div>

                    {bid.isDirectlyComparable ? (
                      <Badge
                        variant="outline"
                        className="flex items-center gap-1 border-[#15803D] bg-white font-mono text-[10px] font-bold text-[#15803D]"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {vt('ma3a4effa663f')}
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="flex items-center gap-1 border-[#D97706] bg-[#FFFBEB] font-mono text-[10px] font-bold text-[#B45309]"
                      >
                        <AlertTriangle className="h-3 w-3 text-[#D97706]" />
                        {vt('m65263b4efb63')}
                      </Badge>
                    )}
                  </div>
                </TableCell>

                {/* Commercial Value */}
                <TableCell className="py-3 align-top">
                  <div className="space-y-0.5">
                    <span className="font-space num-tabular block text-sm font-bold text-[#104426]">
                      ₹{commercialSubtotal.toLocaleString(workflowLocale)}
                    </span>
                    <span className="text-[10px] text-[#526A5B]">
                      {vt('mfa7a4706f700')} {bid.validityDays}{' '}
                      {vt('me08c0aa8f558')}
                    </span>
                  </div>
                </TableCell>

                {/* Action / Award */}
                <TableCell className="py-3 text-right align-top">
                  {isAwarded ? (
                    <div className="flex flex-col items-end gap-1.5">
                      <Badge className="bg-[#15803D] font-mono text-[10px] font-bold text-white">
                        <Award className="mr-1 h-3 w-3" /> {vt('m2a70b0b82afb')}
                      </Badge>
                      {!canAward ? null : rfq.canConvertToOrder === false ? (
                        <span className="text-[10px] text-[#526A5B]">
                          {vt('m822f5d5c351e')}
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => onConvertToCart(bid.id)}
                          disabled={convertingBidId === bid.id}
                          className="shadow-stamp h-7 bg-[#15803D] text-xs font-bold hover:bg-[#166534]"
                        >
                          <ShoppingCart className="mr-1 h-3 w-3" />
                          {convertingBidId === bid.id
                            ? vt('m3299f31668b8')
                            : rfq.canConvertToOrder
                              ? vt('m55c2f975beb8')
                              : vt('mcd77718c9af3')}
                        </Button>
                      )}
                    </div>
                  ) : isRejected ? (
                    <Badge
                      variant="secondary"
                      className="font-mono text-[10px] text-[#526A5B]"
                    >
                      {vt('maea4a04a8042')}
                    </Badge>
                  ) : rfq.status === 'awarded' ? (
                    <span className="text-[10px] text-[#526A5B]">
                      {vt('m35e4b3e2cfa9')}
                    </span>
                  ) : !canAward ? (
                    <span className="text-[10px] text-[#526A5B]">
                      {vt('mb409d300da22')}
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => handleAccept(bid.id)}
                      disabled={isAccepting(bid.id)}
                      className="shadow-stamp h-8 bg-[#165B33] text-xs font-bold hover:bg-[#104426]"
                    >
                      <Award className="mr-1 h-3.5 w-3.5" />
                      {isAccepting(bid.id)
                        ? vt('m31409c77894f')
                        : vt('mcd3b346cfa07')}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
