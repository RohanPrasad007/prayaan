'use client';
import { BRAND_CONFIG } from '@/config/brand';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/features/auth/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Field, FieldError, FieldLabel } from '@vt/ui/components/field';
import {
  weightService,
  signedRupees,
  signedDecimal,
  type WeightSnapshot,
  type WeightAgreement,
} from './service';

type Props = {
  consignmentId: string;
  businessId: string;
  buyerBusinessId: string;
  sellerBusinessId: string;
  status: string;
};
export function ConsignmentWeight(props: Props) {
  const { user, status } = useAuth();
  const viewer = status === 'authenticated' ? (user?.id ?? '') : '';
  return (
    <WeightPanel
      key={`${viewer}:${props.businessId}:${props.consignmentId}`}
      {...props}
      viewer={viewer}
    />
  );
}
function WeightPanel({ viewer, ...props }: Props & { viewer: string }) {
  const [notice, setNotice] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const allowed = Boolean(
    viewer &&
    [props.buyerBusinessId, props.sellerBusinessId].includes(props.businessId),
  );
  const query = useQuery({
    queryKey: [
      'consignment-weight',
      viewer,
      props.businessId,
      props.consignmentId,
    ],
    queryFn: () => weightService.read(props.consignmentId),
    enabled: allowed,
    retry: false,
  });
  const actionMutation = useMutation({
    mutationKey: [
      'vendor',
      'consignment-weight',
      viewer,
      props.businessId,
      props.consignmentId,
      'write',
    ],
    mutationFn: (action: () => Promise<unknown>) => action(),
    retry: false,
    networkMode: 'always',
  });
  const act = async (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    let confirmed = false;
    try {
      await actionMutation.mutateAsync(action);
      confirmed = true;
      const result = await query.refetch();
      if (result.error) throw result.error;
      setNotice(
        `Recorded by ${BRAND_CONFIG.name}. No payment or order total changed.`,
      );
    } catch (e) {
      setError(
        confirmed
          ? 'Action was recorded, but updated records could not be loaded. Refresh before another decision.'
          : e instanceof Error
            ? e.message
            : 'Could not confirm this decision. Refresh before retrying.',
      );
      if (!confirmed) await query.refetch();
    } finally {
      setBusy(false);
    }
  };
  return (
    <section
      aria-label="Weight measurements and agreements"
      className="mt-4 flex flex-col gap-4 rounded border p-4"
    >
      <h3 className="font-semibold">Weight measurements and agreements</h3>
      <p>
        Compare ordered → loaded separately from loaded → unloaded. Driver
        reports are not certified scale readings. Operational Fleet review and
        commercial agreement are separate.
      </p>
      {!allowed ? (
        <p>Sign in and select this transaction’s Buyer or Seller business.</p>
      ) : (
        <>
          <Button
            variant="outline"
            disabled={busy || query.isFetching}
            onClick={() => {
              void query.refetch();
            }}
          >
            Refresh weight records
          </Button>
          {query.isPending ? (
            <p role="status">Loading measurements and policy history…</p>
          ) : query.isError ? (
            <p role="alert">
              Weight records unavailable. {query.error.message} Refresh before
              acting.
            </p>
          ) : query.data ? (
            <WeightDetails
              {...props}
              data={query.data}
              busy={busy || query.isFetching}
              act={act}
            />
          ) : null}
          {error && <p role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
        </>
      )}
    </section>
  );
}
type Act = (action: () => Promise<unknown>) => Promise<void>;
function WeightDetails({
  data,
  busy,
  act,
  ...props
}: Props & { data: WeightSnapshot; busy: boolean; act: Act }) {
  const ownSide =
    props.businessId === props.buyerBusinessId
      ? 'buyer_approved_by'
      : 'seller_approved_by';
  const pending = data.policies.some((p) => p.status === 'PENDING');
  const closed = ['DELIVERED', 'CANCELLED'].includes(
    props.status.toUpperCase(),
  );
  return (
    <>
      <h4 className="font-semibold">Tolerance policy versions</h4>
      {!data.activePolicyId && (
        <p>
          No jointly approved active tolerance. There is no default acceptance
          percentage; nonzero unconfigured variance requires review.
        </p>
      )}
      {data.policies.map((p) => (
        <article
          key={p.id}
          className="flex flex-col gap-2 rounded border p-3"
          aria-label={`Policy version ${p.version}`}
        >
          <p>
            Policy v{p.version} · {p.status} · Commodity {p.commodity_id}
          </p>
          <p>
            Ordered → loaded: {(p.ordered_to_loaded_bp / 100).toFixed(2)}% ·
            Loaded → unloaded: {(p.loaded_to_unloaded_bp / 100).toFixed(2)}%
          </p>
          <p>
            Buyer approval: {p.buyer_approved_by ? 'Recorded' : 'Awaiting'} ·
            Seller approval: {p.seller_approved_by ? 'Recorded' : 'Awaiting'} ·
            Proposed {p.proposed_at}
            {p.accepted_at ? ` · Accepted ${p.accepted_at}` : ''}
          </p>
          {p.status === 'PENDING' && !p[ownSide] && (
            <ConfirmedAction
              key={`${p.id}:${p.version}:${p.status}:${p.buyer_approved_by}:${p.seller_approved_by}`}
              busy={busy}
              label={`Approve policy v${p.version}`}
              description={`I approve policy v${p.version}: ${p.ordered_to_loaded_bp} bp ordered-to-loaded and ${p.loaded_to_unloaded_bp} bp loaded-to-unloaded.`}
              action={() =>
                act(() =>
                  weightService.approvePolicy(
                    props.consignmentId,
                    p.id,
                    props.businessId,
                  ),
                )
              }
            />
          )}
        </article>
      ))}
      {!pending && !closed && (
        <PolicyForm
          key={data.activePolicyId ?? 'unconfigured'}
          busy={busy}
          submit={(v) =>
            act(() =>
              weightService.proposePolicy(props.consignmentId, {
                businessId: props.businessId,
                ...v,
              }),
            )
          }
        />
      )}
      {pending && (
        <p>
          A proposal is awaiting the other owner. Resolve it before proposing
          another version.
        </p>
      )}
      {closed && (
        <p>
          Delivered or cancelled cargo cannot receive a new tolerance proposal.
        </p>
      )}
      <h4 className="font-semibold">Recorded measurements and evidence</h4>
      {!data.measurements.length && (
        <p>
          No load or unload recorded. Delivered weight is unknown, not zero.
        </p>
      )}
      {!data.measurements.some((e) => e.kind === 'UNLOAD') &&
        data.measurements.length > 0 && (
          <p>No unload measurement yet; delivery quantity is not confirmed.</p>
        )}
      {data.measurements.map((e) => (
        <article
          key={e.id}
          aria-label={`${e.kind} measurement`}
          className="flex flex-col gap-2 rounded border p-3"
        >
          <p>
            {e.split_drop
              ? `Unloaded at approved drop ${e.split_drop.sequence + 1}`
              : e.kind === 'LOAD'
                ? 'Loaded at pickup'
                : 'Unloaded at destination'}{' '}
            · {e.status} · {e.created_at} · Measurement revision{' '}
            {e.correction_revision ?? 1}
          </p>
          <p>
            Planned weight: {e.planned_weight_kg} kg · Reported net:{' '}
            {e.actual_weight_kg} kg · Packages planned {e.planned_package_count}
            , actual {e.actual_package_count}
          </p>
          {e.weight_assessment ? (
            <>
              <p>
                {e.split_drop_id
                  ? 'Approved drop allocation baseline'
                  : e.weight_assessment.baseline_kind === 'ORDERED'
                    ? 'Ordered baseline'
                    : 'Actual loaded baseline'}
                : {e.weight_assessment.baseline_weight_kg} kg · Signed variance{' '}
                {signedDecimal(e.weight_assessment.delta_weight_kg)} kg /{' '}
                {signedDecimal(e.weight_assessment.delta_percent)}
                {e.weight_assessment.delta_percent === null ? '' : '%'} ·{' '}
                {e.weight_assessment.classification}
              </p>
              <p>
                Assessment policy{' '}
                {e.weight_assessment.policy_id
                  ? `v${e.weight_assessment.policy_version ?? 'unknown'} (${e.weight_assessment.policy_id})`
                  : 'Unconfigured'}{' '}
                · Source {e.weight_assessment.measurement_source} · Scale
                precision{' '}
                {e.weight_assessment.scale_precision_g ?? 'Unavailable'} g
              </p>
              <p>
                Gross {e.weight_assessment.gross_weight_kg ?? 'Unavailable'} kg
                · Tare {e.weight_assessment.tare_weight_kg ?? 'Unavailable'} kg
              </p>
            </>
          ) : (
            <p>Assessment unavailable. Do not infer tolerance or acceptance.</p>
          )}
          {e.items.map((i) => (
            <p key={i.order_item_id}>
              Order line {i.order_item_id}: baseline {i.planned_quantity} →
              reported {i.actual_quantity}
            </p>
          ))}
          <p>
            Evidence reference: {e.evidence_id ?? 'Not supplied'}. Driver
            evidence files retain their Fleet/Driver access restrictions.
          </p>
          {e.variance_note && <p>Variance note: {e.variance_note}</p>}
          <p>
            Measurement reference: {e.id}. A partial unload or Fleet review does
            not revise the invoice.
          </p>
        </article>
      ))}
      <h4 className="font-semibold">Commercial adjustment agreements</h4>
      <p>
        Signed INR paise is an explicit proposed adjustment. Positive/negative
        values are preserved exactly. Even a jointly confirmed agreement does
        not move money or alter the order or payment balance.
      </p>
      {!data.agreements.length && <p>No adjustment proposed.</p>}
      {data.agreements.map((a) => (
        <Agreement
          key={`${a.id}:${a.status}:${a.buyer_approved_by}:${a.seller_approved_by}`}
          record={a}
          busy={busy}
          act={act}
          businessId={props.businessId}
          consignmentId={props.consignmentId}
          ownSide={ownSide}
        />
      ))}
      {data.measurements
        .filter(
          (e) =>
            e.weight_assessment &&
            Number(e.weight_assessment.delta_weight_kg) !== 0 &&
            !data.agreements.some(
              (a) => a.load_event_id === e.id && a.status === 'PROPOSED',
            ),
        )
        .map((e) => (
          <AdjustmentForm
            key={`${e.id}:${e.correction_revision ?? 0}:${data.agreements.filter((a) => a.load_event_id === e.id).length}`}
            eventLabel={`${e.kind} ${e.id}`}
            busy={busy}
            submit={(v) =>
              act(() =>
                weightService.proposeAdjustment(props.consignmentId, {
                  businessId: props.businessId,
                  loadEventId: e.id,
                  ...v,
                }),
              )
            }
          />
        ))}
    </>
  );
}
function Agreement({
  record: a,
  busy,
  act,
  businessId,
  consignmentId,
  ownSide,
}: {
  record: WeightAgreement;
  busy: boolean;
  act: Act;
  businessId: string;
  consignmentId: string;
  ownSide: 'buyer_approved_by' | 'seller_approved_by';
}) {
  return (
    <article
      className="flex flex-col gap-2 rounded border p-3"
      aria-label={`Adjustment version ${a.version}`}
    >
      <p>
        Adjustment v{a.version} · {a.status} · {signedRupees(a.amount_minor)} (
        {a.amount_minor} paise)
      </p>
      <p>Reason: {a.reason}</p>
      <p>Measured event: {a.load_event_id}</p>
      <p>
        Buyer approval: {a.buyer_approved_by ? 'Recorded' : 'Awaiting'} · Seller
        approval: {a.seller_approved_by ? 'Recorded' : 'Awaiting'}
      </p>
      {a.status === 'PROPOSED' && !a[ownSide] && (
        <ConfirmedAction
          label={`Approve adjustment v${a.version}`}
          description={`I approve adjustment v${a.version}: ${signedRupees(a.amount_minor)} (${a.amount_minor} paise), ${a.reason}.`}
          busy={busy}
          action={() =>
            act(() =>
              weightService.approveAdjustment(consignmentId, a.id, businessId),
            )
          }
        />
      )}
      {['PROPOSED', 'CONFIRMED'].includes(a.status) && (
        <DisputeForm
          busy={busy}
          submit={(note) =>
            act(() =>
              weightService.dispute(consignmentId, a.id, businessId, note),
            )
          }
        />
      )}
      <h5 className="font-semibold">Agreement audit</h5>
      {a.events.length ? (
        a.events.map((e, i) => (
          <p key={i}>
            {e.kind} · {e.created_at} · Business {e.business_id}
            {e.note ? ` · ${e.note}` : ''}
          </p>
        ))
      ) : (
        <p>No audit events returned.</p>
      )}
    </article>
  );
}
function ConfirmedAction({
  description,
  label,
  busy,
  action,
}: {
  description: string;
  label: string;
  busy: boolean;
  action: () => Promise<void>;
}) {
  const [checked, setChecked] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <label>
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
          disabled={busy}
        />{' '}
        {description}
      </label>
      <Button
        disabled={busy || !checked}
        onClick={() => {
          void action();
        }}
      >
        {label}
      </Button>
    </div>
  );
}
const tolerance = z.object({
  orderedToLoadedBp: z
    .string()
    .regex(/^(0|[1-9]\d{0,4})$/)
    .refine((v) => Number(v) <= 10000, 'Maximum 10000 basis points'),
  loadedToUnloadedBp: z
    .string()
    .regex(/^(0|[1-9]\d{0,4})$/)
    .refine((v) => Number(v) <= 10000, 'Maximum 10000 basis points'),
});
const adjustment = z.object({
  amountMinor: z
    .string()
    .regex(/^-?(0|[1-9]\d{0,14})$/, 'Use a signed whole INR paise amount'),
  reason: z.string().trim().min(10).max(1000),
});
const dispute = z.object({ note: z.string().trim().min(10).max(1000) });
function FormShell({
  title,
  children,
  onSubmit,
  busy,
}: {
  title: string;
  children: ReactNode;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  busy: boolean;
}) {
  return (
    <form
      aria-label={title}
      onSubmit={onSubmit}
      className="flex flex-col gap-3 rounded border p-3"
    >
      <h5 className="font-semibold">{title}</h5>
      {children}
      <Button type="submit" disabled={busy}>
        {title}
      </Button>
    </form>
  );
}
function PolicyForm({
  busy,
  submit,
}: {
  busy: boolean;
  submit: (v: {
    orderedToLoadedBp: number;
    loadedToUnloadedBp: number;
  }) => Promise<void>;
}) {
  const id = useId();
  const f = useForm<z.infer<typeof tolerance>>({
    resolver: zodResolver(tolerance),
    defaultValues: { orderedToLoadedBp: '', loadedToUnloadedBp: '' },
  });
  return (
    <FormShell
      title="Propose tolerance policy"
      busy={busy}
      onSubmit={(e) => {
        void f.handleSubmit((v) =>
          submit({
            orderedToLoadedBp: Number(v.orderedToLoadedBp),
            loadedToUnloadedBp: Number(v.loadedToUnloadedBp),
          }),
        )(e);
      }}
    >
      <p>
        No default: enter explicitly agreed basis points; 100 bp = 1%. You
        approve your business’s side; the other owner must approve this version.
      </p>
      <Field>
        <FieldLabel htmlFor={`${id}-ordered`}>
          Ordered-to-loaded basis points
        </FieldLabel>
        <Input
          id={`${id}-ordered`}
          {...f.register('orderedToLoadedBp')}
          disabled={busy}
        />
        <FieldError errors={[f.formState.errors.orderedToLoadedBp]} />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-unloaded`}>
          Loaded-to-unloaded basis points
        </FieldLabel>
        <Input
          id={`${id}-unloaded`}
          {...f.register('loadedToUnloadedBp')}
          disabled={busy}
        />
        <FieldError errors={[f.formState.errors.loadedToUnloadedBp]} />
      </Field>
    </FormShell>
  );
}
function AdjustmentForm({
  busy,
  submit,
  eventLabel,
}: {
  busy: boolean;
  eventLabel: string;
  submit: (v: z.infer<typeof adjustment>) => Promise<void>;
}) {
  const f = useForm<z.infer<typeof adjustment>>({
    resolver: zodResolver(adjustment),
    defaultValues: { amountMinor: '', reason: '' },
  });
  return (
    <FormShell
      title={`Propose adjustment for ${eventLabel}`}
      busy={busy}
      onSubmit={(e) => {
        void f.handleSubmit(submit)(e);
      }}
    >
      <Field>
        <label>
          Signed INR paise
          <Input {...f.register('amountMinor')} disabled={busy} />
        </label>
        <FieldError errors={[f.formState.errors.amountMinor]} />
      </Field>
      <Field>
        <label>
          Adjustment reason
          <Textarea
            {...f.register('reason')}
            maxLength={1000}
            disabled={busy}
          />
        </label>
        <FieldError errors={[f.formState.errors.reason]} />
      </Field>
    </FormShell>
  );
}
function DisputeForm({
  busy,
  submit,
}: {
  busy: boolean;
  submit: (note: string) => Promise<void>;
}) {
  const f = useForm<z.infer<typeof dispute>>({
    resolver: zodResolver(dispute),
    defaultValues: { note: '' },
  });
  return (
    <FormShell
      title="Dispute adjustment"
      busy={busy}
      onSubmit={(e) => {
        void f.handleSubmit((v) => submit(v.note))(e);
      }}
    >
      <Field>
        <label>
          Dispute reason
          <Textarea {...f.register('note')} maxLength={1000} disabled={busy} />
        </label>
        <FieldError errors={[f.formState.errors.note]} />
      </Field>
    </FormShell>
  );
}
