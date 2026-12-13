'use client';

import React, { useState } from 'react';
import {
  OperationalPin,
  type GateAddress,
} from '@/features/locations/operational-pin';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { Plus, FileText, CheckCircle2, AlertCircle } from 'lucide-react';
import { SupportedUnit, SUPPORTED_UNITS } from '@/lib/constants';
import { negotiationService } from '@/services';
import { vendorPublicEnv } from '@/env/client';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { Field, FieldError, FieldLabel } from '@vt/ui/components/field';
import { TradeMandiReference } from '@/features/catalogue/components/trade-mandi-reference';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

interface CreateRFQDialogProps {
  onRFQCreated: () => void;
  trigger?: React.ReactNode;
}

const API_RFQ_UNITS: SupportedUnit[] = [
  'Kilogram',
  'Tonne',
  'Litre',
  'Piece',
  'Bag',
  'Box',
  'Carton',
];
const rfqSchema = z
  .object({
    commodity: z
      .string()
      .trim()
      .min(2, 'Enter the requested commodity or item.')
      .max(180),
    variety: z.string().trim().max(180),
    targetQuantity: z
      .number()
      .positive('Target quantity must be greater than zero.')
      .max(1_000_000_000)
      .multipleOf(0.0001, 'Use at most four decimal places.'),
    unit: z.string().min(1, 'Select a unit.'),
    deliveryDestination: z
      .string()
      .trim()
      .min(2, 'Delivery destination is required.'),
    submissionDeadline: z.iso.date(),
    targetFulfillmentDate: z.iso.date(),
    preferredTerms: z.string().trim().max(2000),
  })
  .superRefine((values, context) => {
    const deadline = new Date(
      `${values.submissionDeadline}T23:59:00+05:30`,
    ).getTime();
    if (deadline <= Date.now() + 60_000) {
      context.addIssue({
        code: 'custom',
        path: ['submissionDeadline'],
        message: 'The quotation deadline must be in the future.',
      });
    }
    if (deadline > Date.now() + 90 * 86_400_000) {
      context.addIssue({
        code: 'custom',
        path: ['submissionDeadline'],
        message: 'The quotation deadline must be within 90 days.',
      });
    }
    if (values.targetFulfillmentDate <= values.submissionDeadline) {
      context.addIssue({
        code: 'custom',
        path: ['targetFulfillmentDate'],
        message: 'Fulfillment must be after the quotation deadline.',
      });
    }
  });
type RFQValues = z.infer<typeof rfqSchema>;

export function CreateRFQDialog({
  onRFQCreated,
  trigger,
}: CreateRFQDialogProps) {
  const [open, setOpen] = useState(false);
  const [gate, setGate] = useState<GateAddress>({ city: '', address: '' });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { user } = useAuth();
  const { activeBusinessId, hasCapability } = useWorkspace();
  const businessId = activeBusinessId || user?.business?.id || '';
  const selectedBusiness = user?.businesses?.find(
    (business) => business.id === businessId,
  );
  const businessName =
    selectedBusiness?.name ||
    (user?.business?.id === businessId ? user.business.name : '') ||
    '';
  const form = useForm<RFQValues>({
    resolver: zodResolver(rfqSchema),
    defaultValues: {
      commodity: '',
      variety: '',
      targetQuantity: 50,
      unit: 'Tonne',
      deliveryDestination: '',
      submissionDeadline: new Date(Date.now() + 7 * 86400000)
        .toISOString()
        .slice(0, 10),
      targetFulfillmentDate: new Date(Date.now() + 14 * 86400000)
        .toISOString()
        .slice(0, 10),
      preferredTerms: '',
    },
  });
  const referenceUnit = useWatch({ control: form.control, name: 'unit' });
  const gateAddress = useWatch({
    control: form.control,
    name: 'deliveryDestination',
  });
  const handleSubmit = form.handleSubmit(async (values) => {
    if (submitting) return;
    if (!businessId || !businessName || !hasCapability('BUYER')) {
      setError('Select a buyer business before publishing a request.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await negotiationService.createRFQ({
        buyerId: businessId,
        buyerBusinessName: businessName,
        commodity: values.commodity,
        variety: values.variety || undefined,
        targetQuantity: values.targetQuantity,
        unit: values.unit as SupportedUnit,
        deliveryDestination: values.deliveryDestination,
        deliveryGate: gate.pin,
        targetFulfillmentDate: values.targetFulfillmentDate,
        submissionDeadline: values.submissionDeadline,
        preferredTerms: values.preferredTerms,
      });
      setSuccess(
        'Request for Quotation published! Suppliers can now submit quotations.',
      );
      onRFQCreated();
      setTimeout(() => {
        setOpen(false);
        setSuccess(null);
        form.reset();
        setGate({ city: '', address: '' });
      }, 1500);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Failed to create RFQ.',
      );
    } finally {
      setSubmitting(false);
    }
  });
  const fieldError = form.formState.errors;
  const fieldClass = 'text-xs border-[#D7E4DC] bg-white font-mono';
  const labelClass =
    'text-xs font-mono font-bold text-[#475D50] uppercase block';

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button className="shadow-stamp h-9 text-xs font-bold sm:text-sm">
            <Plus className="mr-1.5 h-4 w-4" />
            Create Request for Quote (RFQ)
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto border border-[#165B33] bg-[#F6F9F7] p-6">
        <DialogHeader>
          <DialogTitle className="font-space flex items-center gap-2 text-lg font-bold text-[#112218]">
            <FileText className="h-5 w-5 text-[#165B33]" />
            Publish Wholesale Request for Quotation
          </DialogTitle>
        </DialogHeader>
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle className="text-xs font-bold uppercase">
              Publishing failed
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
        <form onSubmit={handleSubmit} className="space-y-4 pt-1" noValidate>
          <div className="grid grid-cols-2 gap-3">
            <Field data-invalid={Boolean(fieldError.commodity)}>
              <FieldLabel htmlFor="rfq-commodity" className={labelClass}>
                Commodity
              </FieldLabel>
              <Input
                id="rfq-commodity"
                {...form.register('commodity')}
                placeholder="e.g. Wheat"
                maxLength={180}
                aria-invalid={Boolean(fieldError.commodity)}
                className={fieldClass}
              />
              <FieldError>{fieldError.commodity?.message}</FieldError>
            </Field>
            <Field data-invalid={Boolean(fieldError.variety)}>
              <FieldLabel htmlFor="rfq-variety" className={labelClass}>
                Variety / Grade
              </FieldLabel>
              <Input
                id="rfq-variety"
                {...form.register('variety')}
                placeholder="e.g. Swarna Sub-1"
                aria-invalid={Boolean(fieldError.variety)}
                className={fieldClass}
              />
              <FieldError>{fieldError.variety?.message}</FieldError>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field data-invalid={Boolean(fieldError.targetQuantity)}>
              <FieldLabel htmlFor="rfq-quantity" className={labelClass}>
                Target Volume
              </FieldLabel>
              <Input
                id="rfq-quantity"
                type="number"
                min="0.0001"
                step="0.0001"
                {...form.register('targetQuantity', { valueAsNumber: true })}
                aria-invalid={Boolean(fieldError.targetQuantity)}
                className={fieldClass}
              />
              <FieldError>{fieldError.targetQuantity?.message}</FieldError>
            </Field>
            <Field data-invalid={Boolean(fieldError.unit)}>
              <FieldLabel htmlFor="rfq-unit" className={labelClass}>
                Standardized Unit
              </FieldLabel>
              <Controller
                name="unit"
                control={form.control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="rfq-unit"
                      aria-invalid={Boolean(fieldError.unit)}
                      className={fieldClass}
                    >
                      <SelectValue placeholder="Select unit" />
                    </SelectTrigger>
                    <SelectContent>
                      {API_RFQ_UNITS.map((unit) => (
                        <SelectItem key={unit} value={unit}>
                          {unit}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldError>{fieldError.unit?.message}</FieldError>
            </Field>
          </div>
          <Field data-invalid={Boolean(fieldError.deliveryDestination)}>
            <FieldLabel htmlFor="rfq-destination" className={labelClass}>
              Delivery Destination Hub
            </FieldLabel>
            <Input
              id="rfq-destination"
              {...form.register('deliveryDestination', {
                onChange: () => setGate({ ...gate, pin: undefined }),
              })}
              placeholder="e.g. Bhubaneswar Warehouse Hub"
              aria-invalid={Boolean(fieldError.deliveryDestination)}
              className={fieldClass}
            />
            <FieldError>{fieldError.deliveryDestination?.message}</FieldError>
          </Field>
          <label className="block text-sm">
            Delivery gate city
            <Input
              value={gate.city}
              onChange={(e) =>
                setGate({ ...gate, city: e.target.value, pin: undefined })
              }
            />
          </label>
          <OperationalPin
            city={gate.city}
            address={gateAddress}
            kind="DELIVERY_GATE"
            value={gate.pin}
            onChange={(pin) => setGate({ ...gate, pin })}
            onAddressChange={(next) => {
              setGate(next);
              form.setValue('deliveryDestination', next.address, {
                shouldValidate: true,
              });
            }}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field data-invalid={Boolean(fieldError.submissionDeadline)}>
              <FieldLabel htmlFor="rfq-deadline" className={labelClass}>
                Quotation Submission Deadline
              </FieldLabel>
              <Input
                id="rfq-deadline"
                type="date"
                {...form.register('submissionDeadline')}
                aria-invalid={Boolean(fieldError.submissionDeadline)}
                className={fieldClass}
              />
              <FieldError>{fieldError.submissionDeadline?.message}</FieldError>
            </Field>
            <Field data-invalid={Boolean(fieldError.targetFulfillmentDate)}>
              <FieldLabel htmlFor="rfq-fulfillment" className={labelClass}>
                Target Fulfillment Date
              </FieldLabel>
              <Input
                id="rfq-fulfillment"
                type="date"
                {...form.register('targetFulfillmentDate')}
                aria-invalid={Boolean(fieldError.targetFulfillmentDate)}
                className={fieldClass}
              />
              <FieldError>
                {fieldError.targetFulfillmentDate?.message}
              </FieldError>
            </Field>
          </div>
          <Field data-invalid={Boolean(fieldError.preferredTerms)}>
            <FieldLabel htmlFor="rfq-terms" className={labelClass}>
              Quality Specs &amp; Preferred Terms
            </FieldLabel>
            <Textarea
              id="rfq-terms"
              rows={2}
              {...form.register('preferredTerms')}
              placeholder="Moisture, packaging, delivery requirements"
              aria-invalid={Boolean(fieldError.preferredTerms)}
              className={fieldClass}
            />
            <FieldError>{fieldError.preferredTerms?.message}</FieldError>
          </Field>
          <TradeMandiReference contextId="new-rfq" unit={referenceUnit} />
          <div className="flex gap-2 pt-2">
            <Button
              type="submit"
              disabled={submitting}
              className="shadow-stamp flex-1 font-bold"
            >
              {submitting ? 'Publishing RFQ...' : 'Publish RFQ to Market'}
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
      </DialogContent>
    </Dialog>
  );
}
