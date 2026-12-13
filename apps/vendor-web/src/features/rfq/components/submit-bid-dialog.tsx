'use client';

import React, { useState } from 'react';
import {
  OperationalPin,
  type GateAddress,
} from '@/features/locations/operational-pin';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { Send, CheckCircle2, AlertCircle, Info, Building2 } from 'lucide-react';
import { RequestForQuote } from '@/types/negotiation';
import { negotiationService } from '@/services';
import { vendorPublicEnv } from '@/env/client';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { rupeesToMinor } from '@/lib/money-adapter';
import { Field, FieldError, FieldLabel } from '@vt/ui/components/field';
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
import { Badge } from '@/components/ui/badge';
import { TradeMandiReference } from '@/features/catalogue/components/trade-mandi-reference';
import { MultiItemQuoteDialog } from './multi-item-quote-dialog';

interface SubmitBidDialogProps {
  rfq: RequestForQuote;
  onBidSubmitted?: () => void;
  onQuoteSubmitted?: () => void;
  trigger?: React.ReactNode;
}

const quoteSchema = z.object({
  offeredPrice: z
    .number()
    .positive('Enter a price greater than zero.')
    .max(1_000_000_000, 'Price is too large.')
    .refine((value) => {
      try {
        rupeesToMinor(value);
        return true;
      } catch {
        return false;
      }
    }, 'Use at most two decimal places.'),
  offeredQuantity: z
    .number()
    .positive('Enter a quantity greater than zero.')
    .max(1_000_000_000, 'Quantity is too large.')
    .multipleOf(0.0001, 'Use at most four decimal places.'),
  originLocation: z.string().trim(),
  validityDays: z.number().int().min(1).max(89),
  notes: z.string().trim().max(2000),
});

type QuoteValues = z.infer<typeof quoteSchema>;

export function SubmitBidDialog(props: SubmitBidDialogProps) {
  if ((props.rfq.items?.length ?? 0) > 1)
    return <MultiItemQuoteDialog {...props} />;
  return <SingleItemBidDialog {...props} />;
}
function SingleItemBidDialog({
  rfq,
  onBidSubmitted,
  onQuoteSubmitted,
  trigger,
}: SubmitBidDialogProps) {
  const [open, setOpen] = useState(false);
  const [gate, setGate] = useState<GateAddress>({ city: '', address: '' });
  const { user } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const queryClient = useQueryClient();
  const businessId = activeBusinessId || user?.business?.id || '';
  const form = useForm<QuoteValues>({
    resolver: zodResolver(quoteSchema),
    defaultValues: {
      offeredPrice: 0,
      offeredQuantity: rfq.targetQuantity,
      originLocation: '',
      validityDays: 7,
      notes: '',
    },
  });
  const offeredPrice = useWatch({
    control: form.control,
    name: 'offeredPrice',
  });
  const gateAddress = useWatch({
    control: form.control,
    name: 'originLocation',
  });
  const offeredQuantity = useWatch({
    control: form.control,
    name: 'offeredQuantity',
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isPartial = offeredQuantity < rfq.targetQuantity;
  const calculatedTotal = (offeredPrice || 0) * (offeredQuantity || 0);
  const submitBid = useMutation({
    mutationFn: (values: QuoteValues) =>
      negotiationService.submitQuote(rfq.id, {
        sellerId: businessId,
        sellerBusinessName: user?.businessName || '',
        offeredPricePerUnit: values.offeredPrice,
        offeredQuantity: values.offeredQuantity,
        unit: rfq.unit,
        originLocation: values.originLocation,
        pickupGate: gate.pin,
        validityDays: values.validityDays,
        notes: values.notes || undefined,
        isDirectlyComparable: values.offeredQuantity === rfq.targetQuantity,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: vendorQueryKeys.rfq(user?.id ?? '', businessId, rfq.id),
        }),
        queryClient.invalidateQueries({
          queryKey: vendorQueryKeys.rfqs(user?.id ?? '', businessId),
        }),
      ]);
      setSuccess(
        'Commercial quotation submitted! It has been added to the buyer comparison matrix.',
      );
      onQuoteSubmitted?.();
      onBidSubmitted?.();
      setTimeout(() => {
        setOpen(false);
        setSuccess(null);
      }, 1500);
    },
    onError: (err) =>
      setError(
        err instanceof Error ? err.message : 'Failed to submit quotation.',
      ),
  });
  const handleSubmit = form.handleSubmit((values) => {
    if (!businessId) {
      setError('Select a seller business before submitting a quote.');
      return;
    }
    if (values.offeredQuantity > rfq.targetQuantity) {
      form.setError('offeredQuantity', {
        message: 'Quantity cannot exceed the requested volume.',
      });
      return;
    }
    setError(null);
    if (values.originLocation.trim() && !gate.pin) {
      setError(
        'Confirm the pickup gate before including its address in this quotation.',
      );
      return;
    }
    submitBid.mutate(values);
  });

  const isClosed = rfq.status !== 'open';

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button
            className="shadow-stamp h-8 text-xs font-bold"
            disabled={isClosed}
          >
            <Send className="mr-1 h-3.5 w-3.5" />
            Submit Supplier Quote
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto border border-[#165B33] bg-[#F6F9F7] p-6">
        <DialogHeader>
          <DialogTitle className="font-space flex items-center justify-between text-lg font-bold text-[#112218]">
            <span className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-[#165B33]" />
              Submit Commercial Quotation on RFQ
            </span>
            <Badge variant="outline" className="font-mono text-[10px]">
              Ref: {rfq.id}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        {/* Target Request Overview */}
        <div className="space-y-1 rounded border border-[#D7E4DC] bg-white p-3 font-mono text-xs">
          <div className="flex justify-between">
            <span className="text-[#526A5B]">Requested Commodity:</span>
            <strong className="text-[#112218]">
              {rfq.commodity} {rfq.variety ? `(${rfq.variety})` : ''}
            </strong>
          </div>
          <div className="flex justify-between">
            <span className="text-[#526A5B]">Target Volume:</span>
            <strong className="text-[#104426]">
              {rfq.targetQuantity} {rfq.unit}
            </strong>
          </div>
          <div className="flex justify-between">
            <span className="text-[#526A5B]">Destination:</span>
            <span>{rfq.deliveryDestination}</span>
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle className="text-xs font-bold uppercase">
              Validation Error
            </AlertTitle>
            <AlertDescription className="text-xs">{error}</AlertDescription>
          </Alert>
        )}

        {success && (
          <Alert
            variant="success"
            className="border border-[#15803D] bg-[#F4F9F4]"
          >
            <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
            <AlertDescription className="text-xs text-[#112218]">
              {success}
            </AlertDescription>
          </Alert>
        )}

        <TradeMandiReference
          contextId={rfq.id}
          lotId={rfq.referenceLotId}
          unit={rfq.unit}
        />
        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="grid grid-cols-2 gap-3 font-mono text-xs">
            <Field data-invalid={Boolean(form.formState.errors.offeredPrice)}>
              <FieldLabel
                htmlFor="rfq-offered-price"
                className="block font-bold text-[#475D50] uppercase"
              >
                Offered Price (₹ / {rfq.unit})
              </FieldLabel>
              <Input
                id="rfq-offered-price"
                type="number"
                min={0.01}
                step={0.01}
                aria-invalid={Boolean(form.formState.errors.offeredPrice)}
                {...form.register('offeredPrice', { valueAsNumber: true })}
                className="border border-[#D7E4DC] bg-white font-mono text-sm font-bold"
                required
              />
              {form.formState.errors.offeredPrice && (
                <FieldError>
                  {form.formState.errors.offeredPrice.message}
                </FieldError>
              )}
            </Field>

            <Field
              data-invalid={Boolean(form.formState.errors.offeredQuantity)}
            >
              <FieldLabel
                htmlFor="rfq-offered-quantity"
                className="block font-bold text-[#475D50] uppercase"
              >
                Offered Volume ({rfq.unit})
              </FieldLabel>
              <Input
                id="rfq-offered-quantity"
                type="number"
                min={0.0001}
                step={0.0001}
                aria-invalid={Boolean(form.formState.errors.offeredQuantity)}
                {...form.register('offeredQuantity', { valueAsNumber: true })}
                className="border border-[#D7E4DC] bg-white font-mono text-sm font-bold"
                required
              />
              {form.formState.errors.offeredQuantity && (
                <FieldError>
                  {form.formState.errors.offeredQuantity.message}
                </FieldError>
              )}
            </Field>
          </div>

          {/* Comparability Notice */}
          <label className="block text-sm">
            Pickup gate city
            <Input
              value={gate.city}
              onChange={(e) =>
                setGate({ ...gate, city: e.target.value, pin: undefined })
              }
            />
          </label>
          <label className="block text-sm">
            Pickup gate address
            <Input
              {...form.register('originLocation', {
                onChange: () => setGate({ ...gate, pin: undefined }),
              })}
            />
          </label>
          <OperationalPin
            city={gate.city}
            address={gateAddress}
            kind="PICKUP_GATE"
            value={gate.pin}
            onChange={(pin) => setGate({ ...gate, pin })}
            onAddressChange={(next) => {
              setGate(next);
              form.setValue('originLocation', next.address, {
                shouldValidate: true,
              });
            }}
          />
          {isPartial ? (
            <div className="space-y-0.5 rounded border border-[#D97706] bg-[#FFFBEB] p-2.5 font-mono text-xs text-[#B45309]">
              <strong className="block">Partial Quantity Notice:</strong>
              <span>
                Offering {offeredQuantity} {rfq.unit} of {rfq.targetQuantity}{' '}
                {rfq.unit} requested. This quotation will be explicitly flagged
                as &ldquo;Material Difference (Partial Quantity)&rdquo; in the
                buyer matrix.
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 rounded border border-[#15803D] bg-[#F4F9F4] p-2 font-mono text-[11px] text-[#15803D]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Full lot offered — Marked as Directly Comparable</span>
            </div>
          )}

          <div className="flex items-center justify-between rounded border border-[#D7E4DC] bg-[#F0F5F2] p-2.5 font-mono text-xs">
            <span className="text-[#526A5B]">Calculated Commercial Total:</span>
            <span className="num-tabular text-base font-bold text-[#104426]">
              ₹{calculatedTotal.toLocaleString()}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 font-mono text-xs">
            <Field data-invalid={Boolean(form.formState.errors.validityDays)}>
              <FieldLabel
                htmlFor="rfq-validity"
                className="block font-bold text-[#475D50] uppercase"
              >
                Quote Validity (Days)
              </FieldLabel>
              <Input
                id="rfq-validity"
                type="number"
                min={1}
                max={89}
                aria-invalid={Boolean(form.formState.errors.validityDays)}
                {...form.register('validityDays', { valueAsNumber: true })}
                className="border-[#D7E4DC] bg-white text-xs"
                required
              />
              {form.formState.errors.validityDays && (
                <FieldError>
                  {form.formState.errors.validityDays.message}
                </FieldError>
              )}
            </Field>
          </div>

          <div className="flex items-start gap-1.5 rounded border border-[#D7E4DC] bg-white p-2 font-mono text-[10px] text-[#526A5B]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#165B33]" />
            <span>
              PRD §4.8 Rule: RFQ quotations do not consume your daily manual
              2-edits/day listing price allowance and do not modify your
              published catalogue asking prices.
            </span>
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              type="submit"
              disabled={form.formState.isSubmitting || submitBid.isPending}
              className="shadow-stamp flex-1 font-bold"
            >
              {submitBid.isPending
                ? 'Transmitting Quotation...'
                : 'Submit Commercial Quotation'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={form.formState.isSubmitting || submitBid.isPending}
            >
              Cancel
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
