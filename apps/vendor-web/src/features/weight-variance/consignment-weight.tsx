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
import { Field, FieldError, FieldLabel } from '@/i18n/field';
import {
  weightService,
  signedRupees,
  signedDecimal,
  type WeightSnapshot,
  type WeightAgreement,
} from './service';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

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
  const workflowError = useWorkflowError();
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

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
      aria-label={vt('mc1398d81715d')}
      className="mt-4 flex flex-col gap-4 rounded border p-4"
    >
      <h3 className="font-semibold">{vt('mc1398d81715d')}</h3>
      <p>{vt('m6a974f7ebecf')}</p>
      {!allowed ? (
        <p>{vt('mf26b1635f07e')}</p>
      ) : (
        <>
          <Button
            variant="outline"
            disabled={busy || query.isFetching}
            onClick={() => {
              void query.refetch();
            }}
          >
            {vt('m2f1e31737e9d')}
          </Button>
          {query.isPending ? (
            <p role="status">{vt('m5b924d2b7478')}</p>
          ) : query.isError ? (
            <p role="alert">
              {vt('mbd365f0ceec4')} {workflowError(query.error.message)}{' '}
              {vt('m0f0c929910e3')}
            </p>
          ) : query.data ? (
            <WeightDetails
              {...props}
              data={query.data}
              busy={busy || query.isFetching}
              act={act}
            />
          ) : null}
          {error && <p role="alert">{workflowError(error)}</p>}
          {notice && <p role="status">{workflowText(notice)}</p>}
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
  const vt = useWorkflowMessages();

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
      <h4 className="font-semibold">{vt('m5dfeec36009a')}</h4>
      {!data.activePolicyId && <p>{vt('m7cb6102ae3f9')}</p>}
      {data.policies.map((p) => (
        <article
          key={p.id}
          className="flex flex-col gap-2 rounded border p-3"
          aria-label={vt('mfa52cda83ae6', { v0: p.version })}
        >
          <p>
            {vt('m06eebad52f0b')}
            {p.version} · {p.status} {vt('m551ab4888414')} {p.commodity_id}
          </p>
          <p>
            {vt('m6be481ab3a25')} {(p.ordered_to_loaded_bp / 100).toFixed(2)}
            {vt('md14203e9ce63')} {(p.loaded_to_unloaded_bp / 100).toFixed(2)}%
          </p>
          <p>
            {vt('m24b6a9da6352')}{' '}
            {p.buyer_approved_by ? vt('mc7175fa7a0db') : vt('m1f51cd84779f')}{' '}
            {vt('m214c4b38dff6')}{' '}
            {p.seller_approved_by ? vt('mc7175fa7a0db') : vt('m1f51cd84779f')}{' '}
            {vt('mb6abb3b42b34')} {p.proposed_at}
            {p.accepted_at ? vt('m47cf9b02d2fa', { v0: p.accepted_at }) : ''}
          </p>
          {p.status === 'PENDING' && !p[ownSide] && (
            <ConfirmedAction
              key={`${p.id}:${p.version}:${p.status}:${p.buyer_approved_by}:${p.seller_approved_by}`}
              busy={busy}
              label={vt('md6782e16a60e', { v0: p.version })}
              description={vt('m0c4df74e887e', {
                v0: p.version,
                v1: p.ordered_to_loaded_bp,
                v2: p.loaded_to_unloaded_bp,
              })}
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
      {pending && <p>{vt('m9b6eba49b983')}</p>}
      {closed && <p>{vt('m6f334e27608e')}</p>}
      <h4 className="font-semibold">{vt('md35b407f33d3')}</h4>
      {!data.measurements.length && <p>{vt('mb242f5233080')}</p>}
      {!data.measurements.some((e) => e.kind === 'UNLOAD') &&
        data.measurements.length > 0 && <p>{vt('m19e428dcad60')}</p>}
      {data.measurements.map((e) => (
        <article
          key={e.id}
          aria-label={vt('mcbbb9432d3a7', { v0: e.kind })}
          className="flex flex-col gap-2 rounded border p-3"
        >
          <p>
            {e.split_drop
              ? vt('m8ac2621bbd3f', { v0: e.split_drop.sequence + 1 })
              : e.kind === 'LOAD'
                ? vt('m0270e7ab49fc')
                : vt('mcffd1c644591')}{' '}
            · {e.status} · {e.created_at} {vt('mff39dc79e22b')}{' '}
            {e.correction_revision ?? 1}
          </p>
          <p>
            {vt('m4c1602768e45')} {e.planned_weight_kg} {vt('m25cd21828d8f')}{' '}
            {e.actual_weight_kg} {vt('m9daf14a40b6b')} {e.planned_package_count}
            {vt('m6c469832892b')} {e.actual_package_count}
          </p>
          {e.weight_assessment ? (
            <>
              <p>
                {e.split_drop_id
                  ? vt('mf7a73acd81f4')
                  : e.weight_assessment.baseline_kind === 'ORDERED'
                    ? vt('m55947c98e472')
                    : vt('mc9defc585a1f')}
                : {e.weight_assessment.baseline_weight_kg} {vt('mf529f2499ddf')}{' '}
                {signedDecimal(e.weight_assessment.delta_weight_kg)} kg /{' '}
                {signedDecimal(e.weight_assessment.delta_percent)}
                {e.weight_assessment.delta_percent === null ? '' : '%'} ·{' '}
                {e.weight_assessment.classification}
              </p>
              <p>
                {vt('m6fcb94745c12')}{' '}
                {e.weight_assessment.policy_id
                  ? `v${e.weight_assessment.policy_version ?? 'unknown'} (${e.weight_assessment.policy_id})`
                  : vt('m4fc8ba68ea54')}{' '}
                {vt('madc8d23a9bbc')} {e.weight_assessment.measurement_source}{' '}
                {vt('m497ae23259a1')}{' '}
                {e.weight_assessment.scale_precision_g ?? vt('mca1844969742')} g
              </p>
              <p>
                {vt('m0589b626717c')}{' '}
                {e.weight_assessment.gross_weight_kg ?? vt('mca1844969742')}{' '}
                {vt('mcd37e4bd0ad6')}{' '}
                {e.weight_assessment.tare_weight_kg ?? vt('mca1844969742')} kg
              </p>
            </>
          ) : (
            <p>{vt('m00a790d7f060')}</p>
          )}
          {e.items.map((i) => (
            <p key={i.order_item_id}>
              {vt('m3a536a7f265b')} {i.order_item_id}
              {vt('mbe98fd428109')} {i.planned_quantity} {vt('ma6bd4450b0fd')}{' '}
              {i.actual_quantity}
            </p>
          ))}
          <p>
            {vt('mc9d0bcc5319b')} {e.evidence_id ?? vt('m8b427d8a72e0')}
            {vt('m3653fa057fe1')}
          </p>
          {e.variance_note && (
            <p>
              {vt('m9a91176022fa')} {e.variance_note}
            </p>
          )}
          <p>
            {vt('mdf4708e72a8f')} {e.id}
            {vt('mad1514062392')}
          </p>
        </article>
      ))}
      <h4 className="font-semibold">{vt('md252c3ce2328')}</h4>
      <p>{vt('m9869cd9dec3c')}</p>
      {!data.agreements.length && <p>{vt('ma4f25a097c5d')}</p>}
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
  const vt = useWorkflowMessages();

  return (
    <article
      className="flex flex-col gap-2 rounded border p-3"
      aria-label={vt('ma0b7dec7ef57', { v0: a.version })}
    >
      <p>
        {vt('m1e39b9f6f0c4')}
        {a.version} · {a.status} · {signedRupees(a.amount_minor)} (
        {a.amount_minor} {vt('mce6172dab9f1')}
      </p>
      <p>
        {vt('m3425d1086921')} {a.reason}
      </p>
      <p>
        {vt('m0711de830ea2')} {a.load_event_id}
      </p>
      <p>
        {vt('m24b6a9da6352')}{' '}
        {a.buyer_approved_by ? vt('mc7175fa7a0db') : vt('m1f51cd84779f')}{' '}
        {vt('m214c4b38dff6')}{' '}
        {a.seller_approved_by ? vt('mc7175fa7a0db') : vt('m1f51cd84779f')}
      </p>
      {a.status === 'PROPOSED' && !a[ownSide] && (
        <ConfirmedAction
          label={vt('m3cd97e616c41', { v0: a.version })}
          description={vt('m0f1e9aa6ca08', {
            v0: a.version,
            v1: signedRupees(a.amount_minor),
            v2: a.amount_minor,
            v3: a.reason,
          })}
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
      <h5 className="font-semibold">{vt('m87d2beadd9e3')}</h5>
      {a.events.length ? (
        a.events.map((e, i) => (
          <p key={i}>
            {e.kind} · {e.created_at} {vt('m4337ba5e397c')} {e.business_id}
            {e.note ? ` · ${e.note}` : ''}
          </p>
        ))
      ) : (
        <p>{vt('m9808c7e594e2')}</p>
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
  const vt = useWorkflowMessages();

  const id = useId();
  const f = useForm<z.infer<typeof tolerance>>({
    resolver: zodResolver(tolerance),
    defaultValues: { orderedToLoadedBp: '', loadedToUnloadedBp: '' },
  });
  return (
    <FormShell
      title={vt('me982516ca49d')}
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
      <p>{vt('mf881b102cbb0')}</p>
      <Field>
        <FieldLabel htmlFor={`${id}-ordered`}>{vt('md50f5f303ff3')}</FieldLabel>
        <Input
          id={`${id}-ordered`}
          {...f.register('orderedToLoadedBp')}
          disabled={busy}
        />
        <FieldError errors={[f.formState.errors.orderedToLoadedBp]} />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-unloaded`}>
          {vt('me30630bbaeb6')}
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
  const vt = useWorkflowMessages();

  const f = useForm<z.infer<typeof adjustment>>({
    resolver: zodResolver(adjustment),
    defaultValues: { amountMinor: '', reason: '' },
  });
  return (
    <FormShell
      title={vt('mcc191208b928', { v0: eventLabel })}
      busy={busy}
      onSubmit={(e) => {
        void f.handleSubmit(submit)(e);
      }}
    >
      <Field>
        <label>
          {vt('mc80b88b776fa')}
          <Input {...f.register('amountMinor')} disabled={busy} />
        </label>
        <FieldError errors={[f.formState.errors.amountMinor]} />
      </Field>
      <Field>
        <label>
          {vt('mef2f04d44d70')}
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
  const vt = useWorkflowMessages();

  const f = useForm<z.infer<typeof dispute>>({
    resolver: zodResolver(dispute),
    defaultValues: { note: '' },
  });
  return (
    <FormShell
      title={vt('ma0f9840ec594')}
      busy={busy}
      onSubmit={(e) => {
        void f.handleSubmit((v) => submit(v.note))(e);
      }}
    >
      <Field>
        <label>
          {vt('m0ab1f277814e')}
          <Textarea {...f.register('note')} maxLength={1000} disabled={busy} />
        </label>
        <FieldError errors={[f.formState.errors.note]} />
      </Field>
    </FormShell>
  );
}
