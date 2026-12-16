'use client';
import { useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { negotiationService } from '@/services';
import type { RequestForQuote } from '@/types/negotiation';
import { vendorQueryKeys } from '@/features/query/keys';
import { rfqInputLineMinor, rfqMoney } from '../amounts';
import {
  OperationalPin,
  type GateAddress,
} from '@/features/locations/operational-pin';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldError, FieldLabel } from '@/i18n/field';
import { TradeMandiReference } from '@/features/catalogue/components/trade-mandi-reference';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

const schema = z.object({
  lines: z
    .array(
      z.object({
        offeredPricePerUnit: z
          .number()
          .positive('Enter a price greater than zero.')
          .refine((value) => {
            try {
              rfqInputLineMinor(value, 1);
              return true;
            } catch {
              return false;
            }
          }, 'Use a safe price with at most two decimal places.'),
        offeredQuantity: z
          .number()
          .positive('Enter a quantity greater than zero.')
          .max(1_000_000_000)
          .multipleOf(0.0001, 'Use at most four decimal places.'),
      }),
    )
    .min(1)
    .max(50),
  validityDays: z.number().int().min(1).max(89),
});
type Values = z.infer<typeof schema>;
type Props = {
  rfq: RequestForQuote;
  onBidSubmitted?: () => void;
  onQuoteSubmitted?: () => void;
  trigger?: React.ReactNode;
};
export function MultiItemQuoteDialog(props: Props) {
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  return (
    <ScopedQuote
      key={`${status}:${user?.id}:${activeBusinessId}:${props.rfq.id}:${props.rfq.items?.map((i) => `${i.id}:${i.quantity}:${i.unit}`).join('|')}`}
      {...props}
    />
  );
}
function ScopedQuote({
  rfq,
  onBidSubmitted,
  onQuoteSubmitted,
  trigger,
}: Props) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const { user, status } = useAuth();
  const { activeBusinessId, hasCapability } = useWorkspace();
  const businessId = activeBusinessId || user?.business?.id || '';
  const items = rfq.items ?? [];
  const permitted =
    status === 'authenticated' &&
    Boolean(user?.id && businessId) &&
    businessId !== rfq.buyerId &&
    hasCapability('SELLER');
  const [open, setOpen] = useState(false),
    [gate, setGate] = useState<GateAddress>({ city: '', address: '' }),
    [error, setError] = useState(''),
    [success, setSuccess] = useState(false);
  const life = useRef({ active: true, busy: false });
  useEffect(() => {
    const current = life.current;
    current.active = true;
    return () => {
      current.active = false;
    };
  }, []);
  const client = useQueryClient();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      lines: items.map((i) => ({
        offeredQuantity: i.quantity,
        offeredPricePerUnit: 0,
      })),
      validityDays: 7,
    },
  });
  const values = useWatch({ control: form.control, name: 'lines' });
  const totals = items.map((_item, index) => {
    try {
      return rfqInputLineMinor(
        values?.[index]?.offeredPricePerUnit ?? 0,
        values?.[index]?.offeredQuantity ?? 0,
      );
    } catch {
      return null;
    }
  });
  const total = totals.every((t) => t !== null)
    ? totals.reduce((sum, t) => sum + BigInt(t!), 0n).toString()
    : null;
  const partial = items.some(
    (item, index) => values?.[index]?.offeredQuantity !== item.quantity,
  );
  const mutation = useMutation({
    mutationKey: [
      ...vendorQueryKeys.rfq(user?.id ?? '', businessId, rfq.id),
      'quote',
    ],
    retry: false,
    networkMode: 'always',
    mutationFn: async (input: Values) => {
      if (!permitted || rfq.status !== 'open')
        throw new Error(
          'Use an authorized seller business on an open RFQ. Buyers cannot quote their own request.',
        );
      await negotiationService.submitQuote(rfq.id, {
        sellerId: businessId,
        sellerBusinessName: user?.business?.name || user?.businessName || '',
        offeredPricePerUnit: input.lines[0].offeredPricePerUnit,
        offeredQuantity: input.lines[0].offeredQuantity,
        unit: items[0].unit,
        originLocation: gate.address,
        pickupGate: gate.pin,
        validityDays: input.validityDays,
        isDirectlyComparable: !partial,
        items: items.map((item, index) => ({
          rfqItemId: item.id,
          ...input.lines[index],
        })),
      });
      if (!life.current.active) return;
      await Promise.all([
        client.invalidateQueries({
          queryKey: vendorQueryKeys.rfq(user?.id ?? '', businessId, rfq.id),
          exact: true,
        }),
        client.invalidateQueries({
          queryKey: vendorQueryKeys.rfqs(user?.id ?? '', businessId),
          exact: true,
        }),
      ]);
    },
  });
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    void form.handleSubmit(async (input) => {
      if (life.current.busy || success) return;
      for (let i = 0; i < items.length; i++)
        if (input.lines[i].offeredQuantity > items[i].quantity) {
          form.setError(`lines.${i}.offeredQuantity`, {
            message: 'Quantity cannot exceed the requested volume.',
          });
          return;
        }
      if (gate.address.trim() && !gate.pin) {
        setError(
          'Confirm the pickup gate before including its address in this quotation.',
        );
        return;
      }
      life.current.busy = true;
      setError('');
      try {
        await mutation.mutateAsync(input);
        if (!life.current.active) return;
        setSuccess(true);
        onQuoteSubmitted?.();
        onBidSubmitted?.();
      } catch (reason) {
        if (life.current.active)
          setError(
            reason instanceof Error
              ? reason.message
              : 'Quotation was not confirmed. Reload before retrying.',
          );
      } finally {
        life.current.busy = false;
      }
    })(event);
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!mutation.isPending) setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        {trigger || (
          <Button disabled={!permitted || rfq.status !== 'open'}>
            {vt('m2da19c26a2f3')}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{vt('m12f9f59d9fd2')}</DialogTitle>
        </DialogHeader>
        <p>{vt('m9d8a023f973a')}</p>
        {error && <p role="alert">{workflowError(error)}</p>}
        {success ? (
          <>
            <p role="status">
              {vt('me203164a6fcb')} {items.length} {vt('md52b9b74a8bc')}
            </p>
            <Button onClick={() => setOpen(false)}>
              {vt('mfe11748055e1')}
            </Button>
          </>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-4">
            <fieldset disabled={mutation.isPending} className="space-y-4">
              {items.map((item, index) => (
                <section
                  key={item.id}
                  aria-label={vt('m1fbdfa9d4fc1', { v0: item.title })}
                  className="space-y-2 rounded border p-3"
                >
                  <h3 className="font-semibold">
                    {item.title}
                    {item.variety ? ` · ${item.variety}` : ''}
                  </h3>
                  <p>
                    {vt('m65d7deb02f4b')} {item.quantity} {item.unit}
                  </p>
                  <TradeMandiReference
                    contextId={`${rfq.id}:${item.id}:quotation`}
                    lotId={item.lotId}
                    unit={item.unit}
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor={`quote-price-${item.id}`}>
                        {vt('md24421be588a')} {item.unit}) · {item.title}
                      </FieldLabel>
                      <Input
                        id={`quote-price-${item.id}`}
                        type="number"
                        min="0.01"
                        step="0.01"
                        {...form.register(
                          `lines.${index}.offeredPricePerUnit`,
                          { valueAsNumber: true },
                        )}
                        aria-invalid={Boolean(
                          form.formState.errors.lines?.[index]
                            ?.offeredPricePerUnit,
                        )}
                      />
                      <FieldError>
                        {
                          form.formState.errors.lines?.[index]
                            ?.offeredPricePerUnit?.message
                        }
                      </FieldError>
                    </Field>
                    <Field>
                      <FieldLabel htmlFor={`quote-quantity-${item.id}`}>
                        {vt('m1582bdd6a2cf')}
                        {item.unit}) · {item.title}
                      </FieldLabel>
                      <Input
                        id={`quote-quantity-${item.id}`}
                        type="number"
                        min="0.0001"
                        max={item.quantity}
                        step="0.0001"
                        {...form.register(`lines.${index}.offeredQuantity`, {
                          valueAsNumber: true,
                        })}
                        aria-invalid={Boolean(
                          form.formState.errors.lines?.[index]?.offeredQuantity,
                        )}
                      />
                      <FieldError>
                        {
                          form.formState.errors.lines?.[index]?.offeredQuantity
                            ?.message
                        }
                      </FieldError>
                    </Field>
                  </div>
                  <p>
                    {vt('mb49f117e924c')}{' '}
                    {totals[index] === null
                      ? vt('mefc67fb55684')
                      : rfqMoney(totals[index]!)}
                  </p>
                </section>
              ))}
              <p role="status">
                {partial ? vt('m113cfdf40539') : vt('m19acbe6ad587')}
              </p>
              <p className="font-semibold">
                {vt('m2882f5deeaa8')}{' '}
                {total === null ? vt('m25ef992cf944') : rfqMoney(total)}
              </p>
              <Field>
                <FieldLabel htmlFor="multi-quote-validity">
                  {vt('m4c833ea91379')}
                </FieldLabel>
                <Input
                  id="multi-quote-validity"
                  type="number"
                  min="1"
                  max="89"
                  {...form.register('validityDays', { valueAsNumber: true })}
                />
                <FieldError>
                  {form.formState.errors.validityDays?.message}
                </FieldError>
              </Field>
              <label className="block">
                {vt('m7704f7404ef6')}
                <Input
                  value={gate.city}
                  onChange={(event) =>
                    setGate({
                      ...gate,
                      city: event.target.value,
                      pin: undefined,
                    })
                  }
                />
              </label>
              <label className="block">
                {vt('m933ff0a395c3')}
                <Input
                  value={gate.address}
                  onChange={(event) =>
                    setGate({
                      ...gate,
                      address: event.target.value,
                      pin: undefined,
                    })
                  }
                />
              </label>
              <OperationalPin
                city={gate.city}
                address={gate.address}
                kind="PICKUP_GATE"
                value={gate.pin}
                onChange={(pin) => setGate({ ...gate, pin })}
                onAddressChange={setGate}
              />
              <Button
                type="submit"
                disabled={!permitted || mutation.isPending || total === null}
              >
                {mutation.isPending ? vt('m4657d0db4cb9') : vt('m0ce0b20ed7d4')}
              </Button>
            </fieldset>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
