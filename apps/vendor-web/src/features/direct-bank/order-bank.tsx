'use client';
import { BRAND_CONFIG } from '@/config/brand';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { BankPriceConsent } from './bank-price-consent';
import { Input } from '@/components/ui/input';
import { useContactScope } from '@/features/contacts/contacts';
import { checkoutMoney } from '@/features/checkout/price-format';
import { finishConfirmedCheckoutOrder } from '@/services/api/checkout-attempts';
import type { AggregateOrder } from '@/types/order';
import {
  ackFields,
  bankLabels,
  bankService,
  checkReceipt,
  noteFields,
  transferFields,
  type BankContext,
  type BankInstruction,
  type ReceiptIntent,
} from './service';
type Action =
  | 'acknowledge-beneficiary'
  | 'claim'
  | 'confirm-credit'
  | 'dispute'
  | 'withdraw-dispute'
  | 'record-reversal';
type Write = (action: () => Promise<void>, message: string) => Promise<void>;
export function OrderBank({
  order,
  onSaved,
}: {
  order: AggregateOrder;
  onSaved: () => Promise<void>;
}) {
  const scope = useContactScope();
  const priceScope = JSON.stringify([
    scope.viewer,
    scope.businessId,
    order.orderId,
    order.updatedAt,
  ]);
  const [priceState, setPriceState] = useState<{
    scope: string;
    ready: boolean;
  } | null>(null);
  const onPriceReady = useCallback(
    (ready: boolean) =>
      setPriceState((old) =>
        old?.scope === priceScope && old.ready === ready
          ? old
          : { scope: priceScope, ready },
      ),
    [priceScope],
  );
  if (!scope.viewer || !scope.businessId) return null;
  const cargos = order.consignments.filter(
    (c) =>
      scope.businessId === order.buyerId || scope.businessId === c.supplierId,
  );
  if (!cargos.length) return null;
  if (!scope.owner)
    return (
      <p>
        Only a participating business owner can access private direct-bank
        records.
      </p>
    );
  return (
    <section
      aria-label="Direct bank payment records"
      className="mt-5 flex flex-col gap-4 rounded border p-4"
    >
      <h2 className="font-semibold">Direct bank payment records</h2>
      <p>
        Transfer directly in your bank app or branch. {BRAND_CONFIG.name} does
        not hold or move money, operate escrow or independently verify
        settlement. A payer UTR/receipt is a claim only. Goods go separately to
        each Seller; freight goes to the actual carrier. Do not make a new
        transfer just because a request timed out.
      </p>
      {scope.owner &&
        scope.businessId === order.buyerId &&
        order.status === 'placed' && (
          <BankPriceConsent
            key={priceScope}
            viewer={scope.viewer}
            businessId={scope.businessId}
            orderId={order.orderId}
            cargoIds={order.consignments
              .filter((c) => c.status !== 'cancelled')
              .map((c) => c.consignmentId)}
            onReady={onPriceReady}
            onSaved={onSaved}
          />
        )}
      {cargos.map((c) => (
        <ConsignmentBank
          key={`${scope.viewer}:${scope.businessId}:${c.consignmentId}:${order.status === 'placed' ? 'placed' : 'released'}`}
          context={{
            businessId: scope.businessId,
            consignmentId: c.consignmentId,
            buyerBusinessId: order.buyerId,
            sellerBusinessId: c.supplierId,
          }}
          viewer={scope.viewer}
          owner={scope.owner}
          sellerName={c.supplierName}
          placed={order.status === 'placed'}
          canIssue={
            c.status !== 'cancelled' &&
            ((order.status === 'placed' &&
              priceState?.scope === priceScope &&
              priceState.ready) ||
              ([
                'confirmed',
                'assigned',
                'ready_for_dispatch',
                'in_transit',
                'delivery_pending_confirmation',
              ].includes(order.status) &&
                [
                  'PENDING',
                  'READY',
                  'ASSIGNED',
                  'PLACED',
                  'CONFIRMED',
                  'READY_FOR_DISPATCH',
                ].includes(c.backendStatus ?? c.status.toUpperCase())))
          }
        />
      ))}
      {scope.owner &&
        scope.businessId === order.buyerId &&
        order.status === 'placed' && (
          <BankRelease
            key={`${scope.viewer}:${scope.businessId}:${order.orderId}:${order.updatedAt}`}
            businessId={scope.businessId}
            order={order}
            onSaved={onSaved}
          />
        )}
    </section>
  );
}
function ConsignmentBank({
  context,
  viewer,
  owner,
  sellerName,
  placed,
  canIssue,
}: {
  context: BankContext;
  viewer: string;
  owner: boolean;
  sellerName: string;
  placed: boolean;
  canIssue: boolean;
}) {
  const queryClient = useQueryClient(),
    life = useRef({ active: true, busy: false });
  useEffect(() => {
    const current = life.current;
    current.active = true;
    return () => {
      current.active = false;
    };
  }, []);
  const scopedContext = { ...context, isCurrent: () => life.current.active };
  const query = useQuery({
    queryKey: [
      'vendor',
      'bank-instructions',
      viewer,
      context.businessId,
      context.consignmentId,
    ],
    queryFn: () => bankService.read(scopedContext),
    retry: false,
    gcTime: 0,
  });
  const [busy, setBusy] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [generation, setGeneration] = useState(0),
    [issuePurpose, setIssuePurpose] = useState<'GOODS' | 'FREIGHT'>(
      placed ? 'GOODS' : 'FREIGHT',
    ),
    [issueConsent, setIssueConsent] = useState(false);
  async function refresh() {
    if (life.current.busy) return;
    const r = await query.refetch();
    if (!life.current.active) return;
    if (r.error) {
      setError(r.error.message);
      return;
    }
    setUncertain(false);
    setError('');
    setGeneration((v) => v + 1);
    setNotice(
      'Current bank records reloaded. Review the parties, version and status before acting.',
    );
  }
  const writeMutation = useMutation({
    mutationKey: [
      'vendor',
      'bank-instructions',
      viewer,
      context.businessId,
      context.consignmentId,
      'write',
    ],
    mutationFn: (action: () => Promise<void>) => action(),
    retry: false,
    networkMode: 'always',
  });
  async function write(action: () => Promise<void>, message: string) {
    const current = life.current;
    if (current.busy || uncertain || query.isError || query.isFetching) return;
    current.busy = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await writeMutation.mutateAsync(action);
      if (!current.active) return;
      void queryClient.invalidateQueries({
        queryKey: ['vendor', 'bank-events', viewer, context.businessId],
      });
      const r = await query.refetch();
      if (!current.active) return;
      if (r.error || !r.data)
        throw Error(
          'The action may be recorded, but bank record readback failed. Refresh before another action.',
        );
      setGeneration((v) => v + 1);
      setIssueConsent(false);
      setNotice(message);
    } catch (e) {
      if (current.active) {
        setError((e as Error).message);
        setUncertain(true);
      }
    } finally {
      current.busy = false;
      if (current.active) setBusy(false);
    }
  }
  const disabled = busy || uncertain || query.isError || query.isFetching;
  return (
    <section
      aria-label={`Bank records for ${sellerName}`}
      className="flex flex-col gap-3 rounded border p-3"
    >
      <h3 className="font-semibold">
        {sellerName} · Shipment {context.consignmentId}
      </h3>
      <Button
        variant="outline"
        disabled={busy || query.isFetching}
        onClick={() => void refresh()}
      >
        Refresh this shipment’s bank records
      </Button>
      {query.isPending ? (
        <p role="status">Loading private bank instructions…</p>
      ) : query.isError ? (
        <p role="alert">{query.error.message}</p>
      ) : (
        <>
          {!query.data?.length && (
            <p>
              No direct-bank instructions recorded. A demo advance or UTR does
              not create payee-confirmed bank credit.
            </p>
          )}
          {owner &&
            context.businessId === context.buyerBusinessId &&
            canIssue && (
              <div className="flex flex-col gap-2">
                <label>
                  Instruction purpose
                  <select
                    aria-label="Instruction purpose"
                    className="block w-full max-w-full min-w-0"
                    value={issuePurpose}
                    disabled={disabled}
                    onChange={(e) => {
                      setIssuePurpose(e.target.value as 'GOODS' | 'FREIGHT');
                      setIssueConsent(false);
                    }}
                  >
                    {placed && (
                      <option value="GOODS">
                        This Seller’s goods — exact invoice lines
                      </option>
                    )}
                    <option value="FREIGHT">
                      Carrier freight — accepted quote / bound tariff only
                    </option>
                  </select>
                </label>
                <label className="flex gap-2">
                  <input
                    type="checkbox"
                    checked={issueConsent}
                    disabled={disabled}
                    onChange={(e) => setIssueConsent(e.target.checked)}
                  />
                  Request the server’s current instruction for this purpose and
                  review its beneficiary before transferring.
                </label>
                <Button
                  disabled={disabled || !issueConsent}
                  onClick={() =>
                    void write(
                      () => bankService.issue(scopedContext, issuePurpose),
                      'Current instruction confirmed by readback. No funds were moved.',
                    )
                  }
                >
                  Get current {issuePurpose.toLowerCase()} bank instruction
                </Button>
                <p>
                  Missing beneficiary or accepted carrier/bound tariff blocks
                  its instruction. An unbound open-pool tariff never invents a
                  carrier payee.
                </p>
              </div>
            )}
          {query.data?.map((i) => (
            <Instruction
              key={`${i.id}:${generation}`}
              context={scopedContext}
              value={i}
              viewer={viewer}
              owner={owner}
              disabled={disabled}
              write={write}
            />
          ))}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {uncertain && (
        <p>
          Outcome unconfirmed. Refresh and inspect the record before another
          action; do not transfer or create another payment blindly.
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
function Instruction({
  context,
  value: i,
  viewer,
  owner,
  disabled,
  write,
}: {
  context: BankContext;
  value: BankInstruction;
  viewer: string;
  owner: boolean;
  disabled: boolean;
  write: Write;
}) {
  const [reveal, setReveal] = useState(false);
  const payer = owner && context.businessId === i.payerBusinessId,
    payee = owner && context.businessId === i.payeeBusinessId;
  const events = useQuery({
    queryKey: ['vendor', 'bank-events', viewer, context.businessId, i.id],
    queryFn: () => bankService.events(context, i),
    retry: false,
    gcTime: 0,
  });
  const latestDispute = events.data
    ?.filter((e) => e.kind === 'DISPUTED')
    .at(-1);
  return (
    <article
      aria-label={`${i.purpose} instruction ${i.paymentReference}`}
      className="flex flex-col gap-2 rounded border p-3"
    >
      <h4 className="font-semibold">
        {i.purpose === 'GOODS' ? 'Seller goods' : 'Carrier freight'} ·{' '}
        {checkoutMoney(i.amountMinor)}
      </h4>
      <p role="status">{bankLabels[i.status]}</p>
      <p>
        Reference {i.paymentReference} · Order version {i.orderVersion} ·
        Freight price revision {i.freightEstimateId ?? 'Not applicable'}
      </p>
      <p>
        Payer business {i.payerBusinessId} → Payee business {i.payeeBusinessId}.
        Currency {i.currency}.
      </p>
      <p>
        Beneficiary version {i.beneficiary.version}:{' '}
        {i.beneficiary.accountHolder} · IFSC {i.beneficiary.ifsc} · Account{' '}
        {reveal
          ? i.beneficiary.accountNumber
          : `ending ${i.beneficiary.accountLast4}`}
      </p>
      <Button variant="outline" onClick={() => setReveal((v) => !v)}>
        {reveal ? 'Hide' : 'Show'} this instruction’s bank account
      </Button>
      {['VOIDED', 'REVERSED', 'DISPUTED'].includes(i.status) && (
        <p>
          Do not use this record as a new transfer instruction. Reconcile the
          changed, disputed or reversed state first.
        </p>
      )}
      <p>
        Reported UTR: {i.claimedUtr ?? 'None'} · Claimed:{' '}
        {i.claimedAmountMinor ? checkoutMoney(i.claimedAmountMinor) : 'None'} ·
        Payee-confirmed:{' '}
        {i.confirmedAmountMinor
          ? checkoutMoney(i.confirmedAmountMinor)
          : 'None'}
        . Updated {i.updatedAt}.
      </p>
      {payer && i.status === 'INSTRUCTED' && (
        <BankAction
          action="acknowledge-beneficiary"
          context={context}
          instruction={i}
          disabled={disabled}
          write={write}
        />
      )}
      {payer && i.status === 'ACKNOWLEDGED' && (
        <BankAction
          action="claim"
          context={context}
          instruction={i}
          disabled={disabled}
          write={write}
        />
      )}
      {payee && i.status === 'PAYER_CLAIMED' && (
        <BankAction
          action="confirm-credit"
          context={context}
          instruction={i}
          disabled={disabled}
          write={write}
        />
      )}
      {(payer || payee) &&
        !['VOIDED', 'REVERSED', 'DISPUTED'].includes(i.status) && (
          <BankAction
            action="dispute"
            context={context}
            instruction={i}
            disabled={disabled}
            write={write}
          />
        )}
      {(payer || payee) &&
        i.status === 'DISPUTED' &&
        latestDispute?.business_id === context.businessId && (
          <BankAction
            action="withdraw-dispute"
            context={context}
            instruction={i}
            disabled={disabled || events.isFetching || events.isError}
            write={write}
          />
        )}
      {payee &&
        Boolean(i.confirmedAmountMinor) &&
        ['PAYEE_CONFIRMED', 'DISPUTED'].includes(i.status) && (
          <BankAction
            action="record-reversal"
            context={context}
            instruction={i}
            disabled={disabled}
            write={write}
          />
        )}
      {i.claimedUtr && <ReceiptDownload context={context} instruction={i} />}
      <details>
        <summary>Private payment event history</summary>
        {events.isPending ? (
          <p>Loading events…</p>
        ) : events.isError ? (
          <p role="alert">
            {events.error.message} Refresh bank records before withdrawing a
            dispute.
          </p>
        ) : (
          events.data?.map((e) => (
            <p key={e.id}>
              {e.created_at} · {e.kind.replaceAll('_', ' ')} · Business{' '}
              {e.business_id}
              {typeof e.details.note === 'string' ? ` · ${e.details.note}` : ''}
            </p>
          ))
        )}
      </details>
    </article>
  );
}
export function toMinor(text: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(text.trim()))
    throw Error('Enter an exact rupee amount with at most two decimal places.');
  const [rupees, fraction = ''] = text.trim().split('.');
  return (BigInt(rupees!) * 100n + BigInt(fraction.padEnd(2, '0'))).toString();
}
const actionLabels: Record<Action, string> = {
  'acknowledge-beneficiary': `Acknowledge beneficiary checked outside ${BRAND_CONFIG.name}`,
  claim: 'Report transfer — payer claim only',
  'confirm-credit': 'Confirm actual bank credit — payee attestation',
  dispute: 'Open payment dispute',
  'withdraw-dispute': 'Withdraw own business dispute',
  'record-reversal': 'Report reversal of confirmed credit',
};
const formSchema = (action: Action) =>
  z
    .object({
      note: z.string(),
      verificationMethod: z.enum([
        'PHONE_CALL',
        'IN_PERSON',
        'KNOWN_BANK_CONTACT',
      ]),
      utr: z.string(),
      amountRupees: z.string(),
      at: z.string(),
      confirmed: z.boolean(),
    })
    .superRefine((v, c) => {
      if (!v.confirmed)
        c.addIssue({
          code: 'custom',
          path: ['confirmed'],
          message: 'Explicit acknowledgement is required.',
        });
      const add = (issues: z.core.$ZodIssue[]) =>
        issues.forEach((e) =>
          c.addIssue({
            code: 'custom',
            path: e.path.map((p) => (p === 'amountMinor' ? 'amountRupees' : p)),
            message: e.message,
          }),
        );
      if (action === 'claim' || action === 'confirm-credit') {
        let minor = '';
        try {
          minor = toMinor(v.amountRupees);
        } catch (e) {
          c.addIssue({
            code: 'custom',
            path: ['amountRupees'],
            message: (e as Error).message,
          });
        }
        const r = transferFields.safeParse({
          utr: v.utr,
          amountMinor: minor,
          at: v.at,
        });
        if (!r.success) add(r.error.issues);
      }
      if (action !== 'claim') {
        const r =
          action === 'acknowledge-beneficiary'
            ? ackFields.safeParse(v)
            : noteFields.safeParse(v);
        if (!r.success) add(r.error.issues);
      }
    });
type Values = z.infer<ReturnType<typeof formSchema>>;
function BankAction({
  action,
  context,
  instruction: i,
  disabled,
  write,
}: {
  action: Action;
  context: BankContext;
  instruction: BankInstruction;
  disabled: boolean;
  write: Write;
}) {
  const id = useId();
  const form = useForm<Values>({
    resolver: zodResolver(formSchema(action)),
    defaultValues: {
      note: '',
      verificationMethod: 'PHONE_CALL',
      utr: action === 'confirm-credit' ? (i.claimedUtr ?? '') : '',
      amountRupees: '',
      at: '',
      confirmed: false,
    },
  });
  const [receipt, setReceipt] = useState<ReceiptIntent | null>(null),
    [uploading, setUploading] = useState(false);
  const transfer = action === 'claim' || action === 'confirm-credit';
  return (
    <form
      aria-label={actionLabels[action]}
      onChange={(event) => {
        if (!(
          event.target instanceof HTMLInputElement &&
          event.target.type === 'checkbox'
        ))
          form.setValue('confirmed', false);
      }}
      className="flex flex-col gap-2 rounded border p-3"
      onSubmit={form.handleSubmit(async (v) => {
        if (disabled || uploading) return;
        let body: unknown;
        if (transfer) {
          const amountMinor = toMinor(v.amountRupees);
          if (amountMinor !== i.amountMinor) {
            form.setError('amountRupees', {
              message:
                'The actual amount must match the exact instructed amount; reconcile a mismatch rather than claiming full payment.',
            });
            return;
          }
          if (
            action === 'confirm-credit' &&
            v.utr.trim().toUpperCase() !== i.claimedUtr
          ) {
            form.setError('utr', {
              message: 'Statement UTR must match the payer claim.',
            });
            return;
          }
          body =
            action === 'claim'
              ? {
                  utr: v.utr.trim().toUpperCase(),
                  amountMinor,
                  paidAt: new Date(v.at).toISOString(),
                  ...(receipt
                    ? {
                        receiptPath: receipt.storagePath,
                        receiptMime: receipt.mimeType,
                        receiptSizeBytes: receipt.sizeBytes,
                      }
                    : {}),
                }
              : {
                  utr: v.utr.trim().toUpperCase(),
                  creditedAmountMinor: amountMinor,
                  creditedAt: new Date(v.at).toISOString(),
                  statementChecked: true,
                  note: v.note.trim(),
                };
        } else
          body =
            action === 'acknowledge-beneficiary'
              ? ackFields.parse(v)
              : {
                  ...noteFields.parse(v),
                  ...(['dispute', 'withdraw-dispute'].includes(action)
                    ? { businessId: context.businessId }
                    : {}),
                };
        await write(
          () => bankService.action(context, i, action, body),
          `${actionLabels[action]} recorded by API readback. ${BRAND_CONFIG.name} did not verify settlement or move funds.`,
        );
      })}
    >
      <h5 className="font-semibold">{actionLabels[action]}</h5>
      {action === 'acknowledge-beneficiary' && (
        <>
          <p>
            Independently check this exact beneficiary version through a trusted
            separate contact. Reading these details in {BRAND_CONFIG.name} is
            not an out-of-band check.
          </p>
          <label htmlFor={`${id}-method`}>Actual verification method</label>
          <select
            id={`${id}-method`}
            {...form.register('verificationMethod')}
            disabled={disabled}
          >
            <option value="PHONE_CALL">Separate phone call</option>
            <option value="IN_PERSON">In person</option>
            <option value="KNOWN_BANK_CONTACT">Known bank contact</option>
          </select>
        </>
      )}
      {transfer &&
        (['utr', 'amountRupees', 'at'] as const).map((name, index) => (
          <div key={name}>
            <label htmlFor={`${id}-${name}`}>
              {
                [
                  'Actual bank UTR',
                  'Actual bank amount in rupees',
                  'Actual bank time (your local timezone)',
                ][index]
              }
            </label>
            <Input
              id={`${id}-${name}`}
              type={name === 'at' ? 'datetime-local' : 'text'}
              {...form.register(name)}
              disabled={disabled || uploading}
            />
            {form.formState.errors[name] && (
              <p role="alert">{form.formState.errors[name]?.message}</p>
            )}
          </div>
        ))}
      {action !== 'claim' && (
        <>
          <label htmlFor={`${id}-note`}>Action evidence / reason note</label>
          <textarea
            id={`${id}-note`}
            {...form.register('note')}
            disabled={disabled}
          />
          {form.formState.errors.note && (
            <p role="alert">{form.formState.errors.note.message}</p>
          )}
        </>
      )}
      {action === 'claim' && (
        <ReceiptUpload
          context={context}
          instruction={i}
          disabled={disabled}
          onBusy={setUploading}
          onReady={setReceipt}
        />
      )}
      <label className="flex gap-2">
        <input
          type="checkbox"
          {...form.register('confirmed')}
          disabled={disabled || uploading}
        />
        {action === 'confirm-credit'
          ? 'I checked actual credit in the payee bank statement, matching this UTR and exact amount.'
          : action === 'claim'
            ? 'I actually made this transfer in my bank; a UTR/receipt here is a claim, not confirmed credit.'
            : `I am authorized to record this ${action.replaceAll('-', ' ')} for the selected business.`}
      </label>
      {form.formState.errors.confirmed && (
        <p role="alert">{form.formState.errors.confirmed.message}</p>
      )}
      <Button
        type="submit"
        disabled={disabled || uploading || form.formState.isSubmitting}
      >
        {actionLabels[action]}
      </Button>
    </form>
  );
}
function ReceiptUpload({
  context,
  instruction,
  disabled,
  onBusy,
  onReady,
}: {
  context: BankContext;
  instruction: BankInstruction;
  disabled: boolean;
  onBusy: (v: boolean) => void;
  onReady: (v: ReceiptIntent | null) => void;
}) {
  const [file, setFile] = useState<File | null>(null),
    [intent, setIntent] = useState<ReceiptIntent | null>(null),
    [uploaded, setUploaded] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const life = useRef({ active: true, busy: false });
  useEffect(() => {
    const current = life.current;
    current.active = true;
    return () => {
      current.active = false;
    };
  }, []);
  const id = useId();
  async function upload() {
    const current = life.current;
    if (!file || current.busy || disabled) return;
    current.busy = true;
    setBusy(true);
    onBusy(true);
    setError('');
    try {
      const target =
        intent ?? (await bankService.receiptIntent(context, instruction, file));
      if (!current.active) return;
      setIntent(target);
      await bankService.upload(context, instruction, target, file);
      if (!current.active) return;
      setUploaded(true);
      onReady(target);
      onBusy(false);
    } catch (e) {
      if (current.active) setError((e as Error).message);
    } finally {
      current.busy = false;
      if (current.active) setBusy(false);
    }
  }
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id}>
        Optional private transfer receipt (PDF/JPEG/PNG, up to 10 MiB)
      </label>
      <Input
        id={id}
        type="file"
        accept="application/pdf,image/jpeg,image/png"
        disabled={disabled || busy || Boolean(intent)}
        onChange={(e) => {
          setFile(null);
          setError('');
          setUploaded(false);
          onReady(null);
          onBusy(false);
          const selected = e.target.files?.[0];
          if (selected)
            try {
              checkReceipt(selected);
              setFile(selected);
              onBusy(true);
            } catch (reason) {
              setError((reason as Error).message);
            }
        }}
      />
      <Button
        type="button"
        variant="outline"
        disabled={!file || disabled || busy || uploaded}
        onClick={() => void upload()}
      >
        {busy
          ? 'Uploading private receipt…'
          : intent
            ? 'Retry same receipt upload'
            : 'Upload optional receipt'}
      </Button>
      {file && !uploaded && (
        <p>
          Selected receipt is not attached until upload succeeds. A claim
          without a confirmed uploaded receipt records UTR only.
        </p>
      )}
      {uploaded && (
        <p>
          Receipt uploaded privately. It is supporting payer evidence, not proof
          of credit.
        </p>
      )}
      {file && (
        <Button
          type="button"
          variant="outline"
          disabled={disabled || busy}
          onClick={() => {
            setFile(null);
            setIntent(null);
            setUploaded(false);
            setError('');
            onReady(null);
            onBusy(false);
          }}
        >
          Continue without this optional receipt
        </Button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function ReceiptDownload({
  context,
  instruction,
}: {
  context: BankContext;
  instruction: BankInstruction;
}) {
  const [url, setUrl] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const life = useRef({ active: true, url: '', busy: false });
  useEffect(() => {
    const current = life.current;
    current.active = true;
    return () => {
      current.active = false;
      if (current.url) URL.revokeObjectURL(current.url);
    };
  }, []);
  async function prepare() {
    const current = life.current;
    if (current.busy) return;
    current.busy = true;
    setBusy(true);
    setError('');
    try {
      const blob = await bankService.receipt(context, instruction);
      if (!current.active) return;
      if (current.url) URL.revokeObjectURL(current.url);
      current.url = URL.createObjectURL(blob);
      setUrl(current.url);
    } catch (e) {
      if (current.active) setError((e as Error).message);
    } finally {
      current.busy = false;
      if (current.active) setBusy(false);
    }
  }
  return (
    <div>
      <Button variant="outline" disabled={busy} onClick={() => void prepare()}>
        Prepare private payer receipt
      </Button>
      {url && (
        <a
          className="ml-3 underline"
          href={url}
          download={`vt-payer-receipt-${instruction.id}`}
        >
          Download payer-supplied receipt
        </a>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function BankRelease({
  businessId,
  order,
  onSaved,
}: {
  businessId: string;
  order: AggregateOrder;
  onSaved: () => Promise<void>;
}) {
  const [confirmed, setConfirmed] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [uncertain, setUncertain] = useState(false);
  const life = useRef({ active: true, busy: false });
  useEffect(() => {
    const current = life.current;
    current.active = true;
    return () => {
      current.active = false;
    };
  }, []);
  return (
    <section className="flex flex-col gap-2">
      <p>
        Direct-bank release requires full current Seller goods credit and
        required bound-carrier freight credit, not the simulated20% advance.
        Unbound accepted platform freight has no invented payee; server rules
        decide release. Missing quotes, revisions, charges, disputes or
        reversals may block it.
      </p>
      <label className="flex gap-2">
        <input
          type="checkbox"
          checked={confirmed}
          disabled={busy || uncertain}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        I reviewed this order’s current goods/freight records and want the
        server to check release. This does not initiate any bank transfer.
      </label>
      <Button
        disabled={!confirmed || busy || uncertain}
        onClick={async () => {
          const current = life.current;
          if (current.busy) return;
          current.busy = true;
          setBusy(true);
          setError('');
          try {
            await bankService.release(
              businessId,
              order.orderId,
              () => current.active,
            );
            if (!current.active) return;
            finishConfirmedCheckoutOrder(order.orderId);
            await onSaved();
          } catch (e) {
            if (current.active) {
              setError((e as Error).message);
              setUncertain(true);
            }
          } finally {
            current.busy = false;
            if (current.active) setBusy(false);
          }
        }}
      >
        Check confirmed-credit order release
      </Button>
      {error && (
        <p role="alert">
          {error} Refresh the order before another release attempt.
        </p>
      )}
      {uncertain && (
        <Button
          variant="outline"
          onClick={async () => {
            try {
              await onSaved();
              if (life.current.active) {
                setUncertain(false);
                setConfirmed(false);
              }
            } catch (e) {
              if (life.current.active) setError((e as Error).message);
            }
          }}
        >
          Refresh order release state
        </Button>
      )}
    </section>
  );
}
