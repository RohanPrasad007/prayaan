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
import {
  useWorkflowError,
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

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
  const workflowLocale = useWorkflowLocale();

  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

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
            {vt('mcc8dbe873af8')}
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-w-lg border border-[#165B33] bg-[#F6F9F7] p-6">
        <DialogHeader>
          <DialogTitle className="font-space flex items-center gap-2 text-lg font-bold text-[#112218]">
            <Handshake className="h-5 w-5 text-[#165B33]" />
            {vt('mff37357dcb49')}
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
                  {vt('m067cdf26b6bf')}
                </AlertTitle>
                <AlertDescription className="text-xs text-[#112218]">
                  {vt('m5373c7f8a5a6')} <strong>{createdThreadId}</strong>{' '}
                  {vt('m9d201fbd6f47')} {product.sellerBusinessName}
                  {vt('ma994c70ceb54')}
                </AlertDescription>
              </div>
            </Alert>

            <div className="space-y-1 rounded border border-[#D7E4DC] bg-white p-3 font-mono text-xs">
              <div className="flex justify-between">
                <span className="text-[#526A5B]">{vt('m8e51617434c9')}</span>
                <span className="font-bold text-[#112218]">
                  ₹{proposedPrice.toLocaleString(workflowLocale)} /{' '}
                  {product.unit}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526A5B]">{vt('mb2c7cfd6f22f')}</span>
                <span className="font-bold text-[#112218]">
                  {proposedQuantity} {product.unit}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#D7E4DC] pt-1">
                <span className="text-[#526A5B]">{vt('m2662a26f83e2')}</span>
                <span className="font-bold text-[#104426]">
                  ₹{calculatedTotal.toLocaleString(workflowLocale)}
                </span>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <Button asChild className="flex-1 font-bold">
                <Link href="/negotiations">
                  {vt('mc73bb5b44a43')}
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" onClick={() => setOpen(false)}>
                {vt('m5b79a4b329ce')}
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-1">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle className="text-xs font-bold uppercase">
                  {vt('m142762b3bdf8')}
                </AlertTitle>
                <AlertDescription className="text-xs">
                  {workflowError(error)}
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-1 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3 text-xs">
              <div className="flex justify-between font-mono">
                <span className="text-[#526A5B]">{vt('m546c32713085')}</span>
                <span className="font-bold text-[#112218]">
                  ₹
                  {product.sellerAskingPricePerUnit.toLocaleString(
                    workflowLocale,
                  )}{' '}
                  / {product.unit}
                </span>
              </div>
              <div className="flex justify-between font-mono text-[11px] text-[#526A5B]">
                <span>
                  {vt('m52b9cd454dc7')} {product.sellerBusinessName}
                </span>
                <span>
                  {vt('m492f5a49ed02')} {product.minimumOrderQuantity}{' '}
                  {product.unit}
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
                  {vt('m9ddadeb7375c')} {product.unit})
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
                  {vt('m08a3be84c286')}
                  {product.unit})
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
                  {vt('m6601b38724fe')}
                  {proposedQuantity} {product.unit}
                  {vt('m3d936bb36bcb')}
                  {product.availableQuantity} {product.unit}
                  {vt('m5d6f8da00025')}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between rounded border border-[#D7E4DC] bg-white p-2.5 font-mono text-xs">
              <span className="text-[#526A5B]">{vt('m2882f5deeaa8')}</span>
              <span className="num-tabular text-base font-bold text-[#104426]">
                ₹{calculatedTotal.toLocaleString(workflowLocale)}
              </span>
            </div>

            <div className="space-y-1">
              <label className="block font-mono text-xs font-bold text-[#475D50] uppercase">
                {vt('m213c3d002c53')}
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
                {vt('m95b16b050f42')}
              </label>
              <Textarea
                rows={2}
                placeholder={vt('me39e22f3481d')}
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
                {submitting ? vt('m22d2afe092b3') : vt('m651e2b59dea3')}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={submitting}
              >
                {vt('m19766ed6ccb2')}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
