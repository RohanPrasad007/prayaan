'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Handshake,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { ProductListing } from '@/types/product';
import { SupportedUnit } from '@/lib/constants';
import { negotiationService } from '@/services';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { TradeMandiReference } from './trade-mandi-reference';

interface NegotiationModalProps {
  product: ProductListing;
  initialQuantity?: number;
  trigger?: React.ReactNode;
}

export function NegotiationModal({
  product,
  initialQuantity,
  trigger,
}: NegotiationModalProps) {
  const { activeBusinessId } = useWorkspace();
  const isOwnListing =
    Boolean(activeBusinessId) && activeBusinessId === product.sellerId;
  const [open, setOpen] = useState(false);
  const [proposedPrice, setProposedPrice] = useState<number>(
    product.sellerAskingPricePerUnit,
  );
  const [proposedQuantity, setProposedQuantity] = useState<number>(
    initialQuantity && initialQuantity >= product.minimumOrderQuantity
      ? initialQuantity
      : product.minimumOrderQuantity,
  );
  const [paymentTerms, setPaymentTerms] = useState(
    'Standard 20% advance simulation, 80% on verified delivery',
  );
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdThreadId, setCreatedThreadId] = useState<string | null>(null);

  const calculatedTotal = proposedPrice * proposedQuantity;
  const isOutOfStock =
    product.supplyMode !== 'ON_DEMAND' &&
    (product.availableQuantity <= 0 || product.status === 'out_of_stock');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusinessId) {
      setError('Select an active buyer business before making an offer.');
      return;
    }
    if (isOwnListing) {
      setError(
        'This lot belongs to the selected business. Manage it in your seller listings.',
      );
      return;
    }
    if (proposedQuantity < product.minimumOrderQuantity) {
      setError(
        `Minimum order quantity for this lot is ${product.minimumOrderQuantity} ${product.unit}.`,
      );
      return;
    }
    if (proposedPrice <= 0) {
      setError('Proposed price must be greater than zero.');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      const thread = await negotiationService.createThread({
        listingId: product.id,
        productTitle: product.title,
        sellerId: product.sellerId,
        sellerName: product.sellerBusinessName,
        buyerId: activeBusinessId,
        originalListingAskingPrice: product.sellerAskingPricePerUnit,
        unit: (product.unit as SupportedUnit) || 'MT',
        proposedPricePerUnit: proposedPrice,
        proposedQuantity,
        paymentTerms,
        notes: notes || undefined,
      });
      setCreatedThreadId(thread.id);
    } catch (err: any) {
      setError(err?.message || 'Failed to submit commercial counteroffer.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetModal = () => {
    setCreatedThreadId(null);
    setError(null);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) handleResetModal();
      }}
    >
      <DialogTrigger asChild>
        {trigger || (
          <Button
            variant="outline"
            className="w-full border border-[#165B33] font-bold text-[#104426] hover:bg-[#E6F4EC]"
            disabled={isOutOfStock || isOwnListing || !activeBusinessId}
          >
            <Handshake className="mr-2 h-4 w-4 text-[#165B33]" />
            Start Commercial Counteroffer / RFQ
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-w-lg border border-[#165B33] bg-[#F6F9F7] p-6">
        <DialogHeader>
          <DialogTitle className="font-space flex items-center gap-2 text-lg font-bold text-[#112218]">
            <Handshake className="h-5 w-5 text-[#165B33]" />
            Submit Commercial Counteroffer
          </DialogTitle>
        </DialogHeader>

        {createdThreadId ? (
          <div className="space-y-4 py-2">
            <Alert
              variant="success"
              className="border border-[#15803D] bg-[#F4F9F4]"
            >
              <CheckCircle2 className="h-5 w-5 text-[#15803D]" />
              <div>
                <AlertTitle className="font-space text-xs font-bold uppercase">
                  Counteroffer Submitted Successfully
                </AlertTitle>
                <AlertDescription className="text-xs text-[#112218]">
                  Thread <strong>{createdThreadId}</strong> has been transmitted
                  to {product.sellerBusinessName}. The supplier will be notified
                  to review or counter.
                </AlertDescription>
              </div>
            </Alert>

            <div className="space-y-1 rounded border border-[#D7E4DC] bg-white p-3 font-mono text-xs">
              <div className="flex justify-between">
                <span className="text-[#526A5B]">Proposed Price:</span>
                <span className="font-bold text-[#112218]">
                  ₹{proposedPrice.toLocaleString()} / {product.unit}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526A5B]">Volume:</span>
                <span className="font-bold text-[#112218]">
                  {proposedQuantity} {product.unit}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#D7E4DC] pt-1">
                <span className="text-[#526A5B]">Commercial Value:</span>
                <span className="font-bold text-[#104426]">
                  ₹{calculatedTotal.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <Button asChild className="flex-1 font-bold">
                <Link href="/negotiations">
                  Open in Trade Chat
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Stay on Listing
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-1">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle className="text-xs font-bold uppercase">
                  Validation Error
                </AlertTitle>
                <AlertDescription className="text-xs">{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3 text-xs">
              <div className="flex justify-between font-mono">
                <span className="text-[#526A5B]">Listing Asking Price:</span>
                <span className="font-bold text-[#112218]">
                  ₹{product.sellerAskingPricePerUnit.toLocaleString()} /{' '}
                  {product.unit}
                </span>
              </div>
              <div className="flex justify-between font-mono text-[11px] text-[#526A5B]">
                <span>Supplier: {product.sellerBusinessName}</span>
                <span>
                  MOQ: {product.minimumOrderQuantity} {product.unit}
                </span>
              </div>
            </div>

            <TradeMandiReference
              contextId={product.id}
              lotId={product.id}
              commodityId={product.commodityId}
              defaultState={product.originState}
              unit={product.unit}
            />
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block font-mono text-xs font-bold text-[#475D50] uppercase">
                  Proposed Price (₹ / {product.unit})
                </label>
                <Input
                  type="number"
                  min={1}
                  value={proposedPrice}
                  onChange={(e) => setProposedPrice(Number(e.target.value))}
                  className="border border-[#D7E4DC] font-mono text-sm"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block font-mono text-xs font-bold text-[#475D50] uppercase">
                  Quantity ({product.unit})
                </label>
                <Input
                  type="number"
                  min={product.minimumOrderQuantity}
                  value={proposedQuantity}
                  onChange={(e) =>
                    setProposedQuantity(Math.max(0, Number(e.target.value)))
                  }
                  className="border border-[#D7E4DC] font-mono text-sm"
                  required
                />
              </div>
            </div>

            {proposedQuantity > product.availableQuantity && (
              <div className="flex items-center gap-1.5 rounded border border-[#16A34A]/30 bg-[#E6F4EC] p-2 font-mono text-[11px] text-[#165B33]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#165B33]" />
                <span>
                  Bulk Volume Request ({proposedQuantity} {product.unit}):
                  Exceeds on-hand stock ({product.availableQuantity}{' '}
                  {product.unit}). Supplier will supply via multi-lot/on-demand
                  delivery.
                </span>
              </div>
            )}

            <div className="flex items-center justify-between rounded border border-[#D7E4DC] bg-white p-2.5 font-mono text-xs">
              <span className="text-[#526A5B]">
                Calculated Commercial Total:
              </span>
              <span className="num-tabular text-base font-bold text-[#104426]">
                ₹{calculatedTotal.toLocaleString()}
              </span>
            </div>

            <div className="space-y-1">
              <label className="block font-mono text-xs font-bold text-[#475D50] uppercase">
                Payment &amp; Advance Terms
              </label>
              <Input
                type="text"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                className="border-[#D7E4DC] text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-mono text-xs font-bold text-[#475D50] uppercase">
                Notes for Supplier (Optional)
              </label>
              <Textarea
                rows={2}
                placeholder="e.g. Can dispatch truck from Bargarh tomorrow if price is agreed."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="border-[#D7E4DC] text-xs"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                type="submit"
                className="shadow-stamp flex-1 font-bold"
                disabled={submitting || isOwnListing || !activeBusinessId}
              >
                {submitting
                  ? 'Submitting Counteroffer...'
                  : 'Transmit Counteroffer'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
