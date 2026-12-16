'use client';

import { useMemo } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Field, FieldError, FieldLabel } from '@/i18n/field';
import { Input } from '@vt/ui/components/input';
import { Textarea } from '@vt/ui/components/textarea';
import { Button } from '@vt/ui/components/button';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

const MAX_QUOTE_MINOR = 999_999_999_999n;

function amountMinor(value: string): string | null {
  const match = /^(0|[1-9]\d{0,9})(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) return null;
  const minor =
    BigInt(match[1]!) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'));
  return minor > 0n && minor <= MAX_QUOTE_MINOR ? String(minor) : null;
}

function quoteSchema(revisingAccepted: boolean) {
  return z
    .object({
      amount: z
        .string()
        .trim()
        .refine(
          (value) => amountMinor(value) !== null,
          'Enter a positive amount with at most two decimal places.',
        ),
      expiry: z.string().refine((value) => {
        const timestamp = new Date(value).getTime();
        return (
          Number.isFinite(timestamp) && timestamp > Date.now() + 5 * 60_000
        );
      }, 'Set an expiry more than five minutes from now.'),
      terms: z
        .string()
        .trim()
        .min(5, 'Describe the services included in the price.')
        .max(2000),
      reason: z.string().trim().max(500),
    })
    .superRefine((values, context) => {
      if (revisingAccepted && values.reason.length < 5) {
        context.addIssue({
          code: 'custom',
          path: ['reason'],
          message: 'Explain why an accepted quote is being revised.',
        });
      }
    });
}

type QuoteValues = z.infer<ReturnType<typeof quoteSchema>>;

export type CarrierQuoteInput = {
  amountMinor: string;
  terms: string;
  expiresAt: string;
  reason?: string;
};

export function CarrierQuoteForm({
  invitationId,
  revisingAccepted,
  onSubmit,
}: {
  invitationId: string;
  revisingAccepted: boolean;
  onSubmit: (input: CarrierQuoteInput) => Promise<void>;
}) {
  const vt = useWorkflowMessages();

  const schema = useMemo(
    () => quoteSchema(revisingAccepted),
    [revisingAccepted],
  );
  const form = useForm<QuoteValues>({
    resolver: zodResolver(schema),
    defaultValues: { amount: '', expiry: '', terms: '', reason: '' },
  });
  const errors = form.formState.errors;
  const submit = form.handleSubmit(async (values) => {
    await onSubmit({
      amountMinor: amountMinor(values.amount)!,
      terms: values.terms,
      expiresAt: new Date(values.expiry).toISOString(),
      ...(values.reason ? { reason: values.reason } : {}),
    });
  });

  return (
    <form onSubmit={submit} noValidate className="grid gap-2 sm:grid-cols-2">
      <Field data-invalid={Boolean(errors.amount)}>
        <FieldLabel htmlFor={`quote-amount-${invitationId}`}>
          {vt('m803137a6140c')}
        </FieldLabel>
        <Input
          id={`quote-amount-${invitationId}`}
          className="bg-surface min-h-11 rounded-sm border-ink-muted text-ink"
          inputMode="decimal"
          aria-invalid={Boolean(errors.amount)}
          aria-describedby={
            errors.amount ? `quote-amount-error-${invitationId}` : undefined
          }
          {...form.register('amount')}
        />
        {errors.amount && (
          <FieldError
            id={`quote-amount-error-${invitationId}`}
            errors={[errors.amount]}
          />
        )}
      </Field>
      <Field data-invalid={Boolean(errors.expiry)}>
        <FieldLabel htmlFor={`quote-expiry-${invitationId}`}>
          {vt('mb613b9ece0d4')}
        </FieldLabel>
        <Input
          id={`quote-expiry-${invitationId}`}
          className="bg-surface min-h-11 rounded-sm border-ink-muted text-ink"
          type="datetime-local"
          aria-invalid={Boolean(errors.expiry)}
          aria-describedby={
            errors.expiry ? `quote-expiry-error-${invitationId}` : undefined
          }
          {...form.register('expiry')}
        />
        {errors.expiry && (
          <FieldError
            id={`quote-expiry-error-${invitationId}`}
            errors={[errors.expiry]}
          />
        )}
      </Field>
      <Field className="sm:col-span-2" data-invalid={Boolean(errors.terms)}>
        <FieldLabel htmlFor={`quote-terms-${invitationId}`}>
          {vt('mb0ba64b8d9a4')}
        </FieldLabel>
        <Textarea
          id={`quote-terms-${invitationId}`}
          className="bg-surface min-h-11 rounded-sm border-ink-muted text-ink"
          aria-invalid={Boolean(errors.terms)}
          aria-describedby={
            errors.terms ? `quote-terms-error-${invitationId}` : undefined
          }
          {...form.register('terms')}
        />
        {errors.terms && (
          <FieldError
            id={`quote-terms-error-${invitationId}`}
            errors={[errors.terms]}
          />
        )}
      </Field>
      {revisingAccepted && (
        <Field className="sm:col-span-2" data-invalid={Boolean(errors.reason)}>
          <FieldLabel htmlFor={`quote-reason-${invitationId}`}>
            {vt('mdd8f96c5a65b')}
          </FieldLabel>
          <Input
            id={`quote-reason-${invitationId}`}
            className="bg-surface min-h-11 rounded-sm border-ink-muted text-ink"
            aria-invalid={Boolean(errors.reason)}
            aria-describedby={
              errors.reason ? `quote-reason-error-${invitationId}` : undefined
            }
            {...form.register('reason')}
          />
          {errors.reason && (
            <FieldError
              id={`quote-reason-error-${invitationId}`}
              errors={[errors.reason]}
            />
          )}
        </Field>
      )}
      <Button
        type="submit"
        disabled={form.formState.isSubmitting}
        className="min-h-11 w-full rounded-sm border border-ink bg-rust text-white hover:bg-rust/90 sm:w-auto"
      >
        {form.formState.isSubmitting
          ? vt('m0a610a31b162')
          : vt('me912982702af')}
      </Button>
    </form>
  );
}
