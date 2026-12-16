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
import { Field, FieldError, FieldLabel } from '@/i18n/field';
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
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';
import { useReferenceLabel } from '@/i18n/reference-label';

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
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();
  const referenceLabel = useReferenceLabel();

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
            {vt('m27d772c249ea')}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto border border-[#165B33] bg-[#F6F9F7] p-6">
        <DialogHeader>
          <DialogTitle className="font-space flex items-center gap-2 text-lg font-bold text-[#112218]">
            <FileText className="h-5 w-5 text-[#165B33]" />
            {vt('m77f7c21c3ba1')}
          </DialogTitle>
        </DialogHeader>
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle className="text-xs font-bold uppercase">
              {vt('md5ef405fbdcf')}
            </AlertTitle>
            <AlertDescription className="text-xs">
              {workflowError(error)}
            </AlertDescription>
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
                {vt('m54fb8a1d0578')}
              </FieldLabel>
              <Input
                id="rfq-commodity"
                {...form.register('commodity')}
                placeholder={vt('md9f389186d76')}
                maxLength={180}
                aria-invalid={Boolean(fieldError.commodity)}
                className={fieldClass}
              />
              <FieldError>{fieldError.commodity?.message}</FieldError>
            </Field>
            <Field data-invalid={Boolean(fieldError.variety)}>
              <FieldLabel htmlFor="rfq-variety" className={labelClass}>
                {vt('m02a6783f6a2f')}
              </FieldLabel>
              <Input
                id="rfq-variety"
                {...form.register('variety')}
                placeholder={vt('m2ff627ad248c')}
                aria-invalid={Boolean(fieldError.variety)}
                className={fieldClass}
              />
              <FieldError>{fieldError.variety?.message}</FieldError>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field data-invalid={Boolean(fieldError.targetQuantity)}>
              <FieldLabel htmlFor="rfq-quantity" className={labelClass}>
                {vt('ma078f49ae566')}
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
                {vt('mf7d2e18e4b02')}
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
                      <SelectValue placeholder={vt('ma8dd0beccaa6')} />
                    </SelectTrigger>
                    <SelectContent>
                      {API_RFQ_UNITS.map((unit) => (
                        <SelectItem key={unit} value={unit}>
                          {referenceLabel(unit)}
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
              {vt('mf2732c7b959b')}
            </FieldLabel>
            <Input
              id="rfq-destination"
              {...form.register('deliveryDestination', {
                onChange: () => setGate({ ...gate, pin: undefined }),
              })}
              placeholder={vt('m130014235033')}
              aria-invalid={Boolean(fieldError.deliveryDestination)}
              className={fieldClass}
            />
            <FieldError>{fieldError.deliveryDestination?.message}</FieldError>
          </Field>
          <label className="block text-sm">
            {vt('m72576bacba01')}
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
                {vt('m83ef2b59c588')}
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
                {vt('mc97cfb5bc2b8')}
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
              {vt('mc331ffcc4cc3')}
            </FieldLabel>
            <Textarea
              id="rfq-terms"
              rows={2}
              {...form.register('preferredTerms')}
              placeholder={vt('m92b9fa78583a')}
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
              {submitting ? vt('me7a65ca7c332') : vt('mb1e4e1e04313')}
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
      </DialogContent>
    </Dialog>
  );
}
