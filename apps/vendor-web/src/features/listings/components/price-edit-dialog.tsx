'use client';

import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { DollarSign, Clock, AlertCircle, CheckCircle2 } from 'lucide-react';
import { ProductListing } from '@/types/product';
import { listingService } from '@/services';
import { useWorkspace } from '@/features/workspace/workspace-context';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

interface PriceEditDialogProps {
  product: ProductListing;
  allowance: {
    usedToday: number;
    remainingToday: number;
    limit: number;
  };
  onPriceUpdated: () => void;
  trigger?: React.ReactNode;
}

export function PriceEditDialog({
  product,
  allowance,
  onPriceUpdated,
  trigger,
}: PriceEditDialogProps) {
  const [open, setOpen] = useState(false);
  const [newPrice, setNewPrice] = useState<number>(
    product.sellerAskingPricePerUnit,
  );
  const { activeBusinessId } = useWorkspace();
  const priceMutation = useMutation({
    mutationFn: (price: number) =>
      listingService.updateListingPrice(product.id, price, activeBusinessId),
    throwOnError: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isLimitReached = allowance.remainingToday <= 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPrice <= 0) {
      setError('Asking price must be greater than zero.');
      return;
    }
    if (newPrice === product.sellerAskingPricePerUnit) {
      setError('New price must be different from the current asking price.');
      return;
    }

    setError(null);
    priceMutation.mutate(newPrice, {
      onSuccess: () => {
        setSuccess(
          `Updated asking price to ₹${newPrice.toLocaleString()} / ${product.unit}.`,
        );
        onPriceUpdated();
        setTimeout(() => {
          setOpen(false);
          setSuccess(null);
        }, 1500);
      },
      onError: (err) =>
        setError(err.message || 'Failed to update listing asking price.'),
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button
            variant="outline"
            size="sm"
            className="h-8 border border-[#D7E4DC] font-mono text-xs font-bold hover:border-[#165B33]"
          >
            <DollarSign className="mr-1 h-3.5 w-3.5 text-[#165B33]" />
            Edit Price
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-w-md border border-[#165B33] bg-[#F6F9F7] p-6">
        <DialogHeader>
          <DialogTitle className="font-space flex items-center justify-between text-lg font-bold text-[#112218]">
            <span className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-[#165B33]" />
              Update Asking Price
            </span>
            <Badge
              variant={isLimitReached ? 'destructive' : 'outline'}
              className="font-mono text-xs"
            >
              {allowance.remainingToday} / {allowance.limit} Edits Left Today
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          {/* Current listing summary */}
          <div className="space-y-1 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3 font-mono text-xs">
            <div className="flex justify-between">
              <span className="text-[#526A5B]">Commodity:</span>
              <strong className="text-[#112218]">{product.title}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#526A5B]">Current Asking Price:</span>
              <strong className="num-tabular text-sm text-[#104426]">
                ₹{product.sellerAskingPricePerUnit.toLocaleString()} /{' '}
                {product.unit}
              </strong>
            </div>
            {product.marketBenchmark && (
              <div className="flex justify-between border-t border-[#D7E4DC] pt-1">
                <span className="text-[#526A5B]">APMC Benchmark:</span>
                <span className="text-[#15803D]">
                  ₹{product.marketBenchmark.pricePerUnit.toLocaleString()} /{' '}
                  {product.marketBenchmark.unit}
                </span>
              </div>
            )}
          </div>

          {/* Feedback messages */}
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <div>
                <AlertTitle className="font-mono text-xs font-bold uppercase">
                  Update Blocked
                </AlertTitle>
                <AlertDescription className="text-xs">{error}</AlertDescription>
              </div>
            </Alert>
          )}

          {success && (
            <Alert
              variant="success"
              className="border border-[#15803D] bg-[#F4F9F4]"
            >
              <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
              <div>
                <AlertTitle className="font-mono text-xs font-bold text-[#15803D] uppercase">
                  Success
                </AlertTitle>
                <AlertDescription className="text-xs text-[#112218]">
                  {success}
                </AlertDescription>
              </div>
            </Alert>
          )}

          {/* Daily Limit Warning if limit reached */}
          {isLimitReached ? (
            <Alert
              variant="warning"
              className="border border-[#D97706] bg-[#FFFBEB]"
            >
              <Clock className="h-4 w-4 text-[#D97706]" />
              <div>
                <AlertTitle className="font-mono text-xs font-bold text-[#B45309] uppercase">
                  Daily Manual Price Limit Reached (2/2)
                </AlertTitle>
                <AlertDescription className="text-xs text-[#475D50]">
                  Under PRD rules, vendors are restricted to 2 manual price
                  updates per IST calendar day to maintain marketplace benchmark
                  stability. Next update window opens tomorrow at 00:00 IST.
                </AlertDescription>
              </div>
            </Alert>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="block font-mono text-xs font-bold text-[#475D50] uppercase">
                  New Asking Price (₹ per {product.unit})
                </label>
                <Input
                  type="number"
                  min={1}
                  value={newPrice}
                  onChange={(e) => setNewPrice(Number(e.target.value))}
                  className="border border-[#D7E4DC] font-mono text-base font-bold text-[#112218]"
                  required
                />
              </div>

              <div className="rounded border border-[#D7E4DC] bg-white p-2.5 font-mono text-[11px] text-[#526A5B]">
                Note: Updating this price consumes 1 of your {allowance.limit}{' '}
                daily price updates. Counteroffers and RFQ negotiations do not
                consume this allowance.
              </div>

              <div className="flex gap-2 pt-2">
                <Button
                  type="submit"
                  className="shadow-stamp flex-1 font-bold"
                  disabled={priceMutation.isPending || isLimitReached}
                >
                  {priceMutation.isPending
                    ? 'Saving New Price...'
                    : 'Confirm Price Update'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                  disabled={priceMutation.isPending}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
