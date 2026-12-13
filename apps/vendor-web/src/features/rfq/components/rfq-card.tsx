'use client';

import React from 'react';
import { FileText, Calendar, MapPin, Users, Award } from 'lucide-react';
import { RequestForQuote } from '@/types/negotiation';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

interface RFQCardProps {
  rfq: RequestForQuote;
  isSelected?: boolean;
  onSelect: (rfqId: string) => void;
}

export function RFQCard({ rfq, isSelected, onSelect }: RFQCardProps) {
  const isAwarded = rfq.status === 'awarded';
  const isOpen = rfq.status === 'open';
  const isReviewing =
    rfq.status === 'reviewing_bids' ||
    (rfq.status as string) === 'reviewing_quotes';

  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={() => {
        onSelect(rfq.id);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(rfq.id);
        }
      }}
      className={`cursor-pointer border p-4 text-left transition-all ${
        isSelected
          ? 'shadow-earth-sm border-[#165B33] bg-[#F6F9F7]'
          : 'border-[#D7E4DC] bg-white hover:border-[#165B33]'
      }`}
    >
      <CardContent className="space-y-2.5 p-0">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <span className="block font-mono text-[10px] font-bold text-[#165B33] uppercase">
              RFQ: {rfq.id}
            </span>
            <h4 className="font-space line-clamp-1 text-sm font-bold text-[#112218]">
              {rfq.commodity} {rfq.variety ? `(${rfq.variety})` : ''}
            </h4>
          </div>

          <Badge
            variant={isAwarded ? 'outline' : isOpen ? 'default' : 'secondary'}
            className="shrink-0 font-mono text-[10px] font-bold uppercase"
          >
            {isAwarded
              ? 'Awarded'
              : isOpen
                ? 'Open for Quotes'
                : rfq.status.replaceAll('_', ' ')}
          </Badge>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-xs text-[#475D50]">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#165B33]" />
          <span className="truncate">
            {rfq.deliveryDestination.split(',')[0]}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-2 font-mono text-xs">
          <div>
            <span className="block text-[10px] text-[#526A5B] uppercase">
              {(rfq.items?.length ?? 0) > 1
                ? 'Requested Items:'
                : 'Target Volume:'}
            </span>
            <strong className="font-space num-tabular text-sm text-[#112218]">
              {(rfq.items?.length ?? 0) > 1
                ? `${rfq.items!.length} item lines`
                : `${rfq.targetQuantity} ${rfq.unit}`}
            </strong>
          </div>

          <div>
            <span className="block text-[10px] text-[#526A5B] uppercase">
              Quotes Received:
            </span>
            <strong className="font-space num-tabular flex items-center gap-1 text-sm text-[#104426]">
              <Users className="h-3.5 w-3.5" />
              {rfq.bids.length} Quote{rfq.bids.length === 1 ? '' : 's'}
            </strong>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#D7E4DC] pt-1 font-mono text-[11px] text-[#526A5B]">
          <span>
            Deadline:{' '}
            {new Date(rfq.submissionDeadline).toLocaleDateString('en-IN', {
              dateStyle: 'short',
            })}
          </span>
          <span className="flex items-center gap-1">
            <Calendar className="h-3 w-3" />
            Fulfill:{' '}
            {rfq.targetFulfillmentDate
              ? new Date(rfq.targetFulfillmentDate).toLocaleDateString(
                  'en-IN',
                  { dateStyle: 'short' },
                )
              : 'Not specified'}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
