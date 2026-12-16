'use client';
import { BRAND_CONFIG } from '@/config/brand';
import { useEffect, useId, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useContactScope } from '@/features/contacts/contacts';
import {
  billCondition,
  billFields,
  checkFile,
  ewayService,
  type EwayContext,
  type EwayRecord,
  type BillFields,
  type UploadIntent,
} from './service';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

type Props = EwayContext & { status: string };
export function ConsignmentEway(props: Props) {
  const scope = useContactScope();
  if (
    !scope.viewer ||
    ![props.sellerBusinessId, props.buyerBusinessId].includes(scope.businessId)
  )
    return null;
  return (
    <ScopedEway
      key={`${scope.viewer}:${scope.businessId}:${props.consignmentId}`}
      {...props}
      viewer={scope.viewer}
      businessId={scope.businessId}
      owner={scope.owner}
    />
  );
}
function ScopedEway(
  props: Props & { viewer: string; businessId: string; owner: boolean },
) {
  const workflowError = useWorkflowError();
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const queryClient = useQueryClient();
  function invalidatePackets() {
    void queryClient.invalidateQueries({
      predicate: (q) =>
        q.queryKey[0] === 'consignment-documents' &&
        q.queryKey.includes(props.businessId) &&
        q.queryKey.includes(props.consignmentId),
    });
  }
  const query = useQuery({
    queryKey: [
      'vendor',
      'party-eway',
      props.viewer,
      props.businessId,
      props.consignmentId,
    ],
    queryFn: () => ewayService.read(props),
    retry: false,
  });
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [transferBusy, setTransferBusy] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [generation, setGeneration] = useState(0),
    [notice, setNotice] = useState('');
  const lifetime = useRef({ active: true, busy: false });
  useEffect(() => {
    const current = lifetime.current;
    current.active = true;
    return () => {
      current.active = false;
    };
  }, []);
  const [clock, setClock] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setClock((v) => v + 1), 30_000);
    return () => clearInterval(timer);
  }, []);
  void clock; // Re-evaluate expiry even when the record does not change.
  async function refresh() {
    if (lifetime.current.busy) return;
    setError('');
    const result = await query.refetch();
    if (!lifetime.current.active) return;
    if (result.error || !result.data) {
      setError(result.error?.message ?? 'Current record is unavailable.');
      return;
    }
    setUncertain(false);
    setGeneration((v) => v + 1);
    setNotice(
      'Current shipment e-way record reloaded. Review it before acting.',
    );
  }
  const writeMutation = useMutation({
    mutationKey: [
      'vendor',
      'eway',
      props.viewer,
      props.businessId,
      props.consignmentId,
      'write',
    ],
    mutationFn: (action: () => Promise<void>) => action(),
    retry: false,
    networkMode: 'always',
  });
  async function write(action: () => Promise<void>, success: string) {
    if (lifetime.current.busy || uncertain || query.isFetching || query.isError)
      return;
    const current = lifetime.current;
    current.busy = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await writeMutation.mutateAsync(action);
      if (!current.active) return;
      invalidatePackets();
      const result = await query.refetch();
      if (!current.active) return;
      if (result.error || !result.data)
        throw Error(
          'The operation may be saved, but current readback failed. Refresh before another write.',
        );
      setNotice(success);
      setGeneration((v) => v + 1);
    } catch (e) {
      if (current.active) {
        invalidatePackets();
        setError(
          e instanceof Error ? e.message : 'Operation could not be confirmed.',
        );
        setUncertain(true);
      }
    } finally {
      current.busy = false;
      if (current.active) setBusy(false);
    }
  }
  const data = query.data;
  const seller = props.owner && props.businessId === props.sellerBusinessId;
  const closed = data
    ? ['CANCELLED', 'DELIVERED'].includes(data.consignmentStatus)
    : ['CANCELLED', 'DELIVERED'].includes(props.status.toUpperCase());
  const generator =
    data?.decision.applicability === 'REQUIRED' &&
    data.decision.generator_business_id === props.businessId;
  const disabled =
    busy || transferBusy || uncertain || query.isFetching || query.isError;
  return (
    <section
      aria-label={vt('m38368a605a7c')}
      className="mt-4 flex flex-col gap-3 rounded border p-4"
    >
      <h3 className="font-semibold">{vt('m38368a605a7c')}</h3>
      <p>
        {BRAND_CONFIG.name} {vt('m28fc71a4cd8b')} {BRAND_CONFIG.name}{' '}
        {vt('m100b176e6bea')}
      </p>
      <Button
        variant="outline"
        disabled={busy || transferBusy || query.isFetching}
        onClick={() => void refresh()}
      >
        {vt('m18533297ab9c')}
      </Button>
      {query.isPending ? (
        <p role="status">{vt('m31f8e7c76661')}</p>
      ) : query.isError ? (
        <p role="alert">{workflowError(query.error.message)}</p>
      ) : data ? (
        <>
          <p>
            {vt('mb32fa4f8e291')}{' '}
            <strong>{data.decision.applicability.replaceAll('_', ' ')}</strong>{' '}
            {vt('m7a532dcda6c2')} {data.decision.version ?? vt('mdc937b598926')}
          </p>
          {data.decision.reason && (
            <p>
              {vt('m75e84df15e4a')} {data.decision.reason}
            </p>
          )}
          <p>
            {vt('maa0c99545a99')}{' '}
            {data.generators.find(
              (g) =>
                g.businessId === data.decision.generator_business_id &&
                g.role === data.decision.generator_role,
            )?.name ??
              data.decision.generator_business_id ??
              vt('mdc937b598926')}{' '}
            {vt('m009dd0d0440e')}{' '}
            {data.decision.generator_role ?? vt('mdc937b598926')}
          </p>
          {data.decision.generator_identifier && (
            <p>
              {vt('m432866907739')} {data.decision.generator_identifier}{' '}
              {vt('ma5446c6e6545')}
            </p>
          )}
          <p>{data.gateEnabled ? vt('md515b4a9fcb5') : vt('m5d5a8d0a0569')}</p>
          <p>
            {vt('mfca10ba3c4a0')}{' '}
            {data.assignedVehicles.length
              ? data.assignedVehicles.join(', ')
              : vt('m2f089528b326')}
          </p>
          {!seller && <p>{vt('m4a9a5b62bae1')}</p>}
          {closed && <p>{vt('md799be1a19d5')}</p>}
          {data.pickupStarted && <p>{vt('m108fee176fbe')}</p>}
          {seller && !closed && !data.pickupStarted && (
            <DecisionForm
              key={`decision:${generation}`}
              data={data}
              disabled={disabled}
              write={write}
              context={props}
            />
          )}
          {generator && !closed && (
            <UploadForm
              key={`upload:${props.consignmentId}:${generation}`}
              context={props}
              data={data}
              disabled={disabled}
              write={write}
              onTransferBusy={setTransferBusy}
              onIntentCreated={invalidatePackets}
              onUncertain={(message) => {
                setError(message);
                setUncertain(true);
              }}
            />
          )}
          <h4 className="font-semibold">{vt('mf7d4831dc6e0')}</h4>
          {!data.bills.length && <p>{vt('m0d12a3f91952')}</p>}
          {data.bills.map((bill) => (
            <article
              key={bill.id}
              className="flex flex-col gap-2 rounded border p-3"
            >
              <p>
                {vt('me51783b4d768')} {bill.bill_number} {vt('m08d2ef03946e')}{' '}
                {bill.invoice_reference} {vt('m7c49190a391b')}{' '}
                {bill.decision_version}
              </p>
              <p role="status">{workflowText(billCondition(data, bill))}</p>
              <p>
                {vt('mb2dc3b5dae96')} {bill.vehicle_number}{' '}
                {vt('mb70d9217d5f0')} {bill.issued_at} {vt('m6b6b8501b9fc')}{' '}
                {bill.valid_until}
              </p>
              <p>
                {vt('mc7175fa7a0db')} {bill.created_at}.{' '}
                {bill.reviewed_at
                  ? vt('me8366b9a852f', {
                      v0: bill.reviewed_at,
                      v1: bill.review_note ?? vt('m90e6391f5cb9'),
                    })
                  : vt('m54961cc877be')}
              </p>
              <p>{vt('m8145d37e5a6d')}</p>
              {bill.status !== 'UPLOAD_PENDING' && (
                <EvidenceDownload
                  key={`${bill.id}:${bill.status}`}
                  context={props}
                  billId={bill.id}
                />
              )}
              {generator &&
                bill.status === 'UPLOAD_PENDING' &&
                bill.decision_version === data.decision.version &&
                !closed && (
                  <Button
                    disabled={disabled}
                    variant="outline"
                    onClick={() =>
                      void write(
                        () => ewayService.complete(props, bill.id),
                        'Upload completion confirmed; independent manual review pending.',
                      )
                    }
                  >
                    {vt('m4cc405972e2f')} {bill.bill_number}
                  </Button>
                )}
              {(seller || generator) &&
                !['CANCELLED', 'REJECTED'].includes(bill.status) && (
                  <CancellationForm
                    key={`${bill.id}:${generation}`}
                    disabled={disabled}
                    cancel={(reason) =>
                      write(
                        () => ewayService.cancel(props, bill.id, reason),
                        'Reported portal cancellation recorded. Required gate must be satisfied by replacement evidence.',
                      )
                    }
                  />
                )}
            </article>
          ))}
          <details>
            <summary>
              {vt('m4c7b6354ec23')} {data.events.length})
            </summary>
            {data.events.map((e) => (
              <p key={e.id}>
                {e.created_at} · {e.kind.replaceAll('_', ' ')}
                {typeof e.details.reason === 'string'
                  ? ` · ${e.details.reason}`
                  : ''}
              </p>
            ))}
          </details>
        </>
      ) : null}
      {error && <p role="alert">{workflowError(error)}</p>}
      {uncertain && <p>{vt('m7f85ac77aa32')}</p>}
      {notice && <p role="status">{workflowText(notice)}</p>}
    </section>
  );
}
const decisionFields = z
  .object({
    applicability: z.enum(['REQUIRED', 'NOT_REQUIRED']),
    reason: z
      .string()
      .trim()
      .min(10, 'Give a shipment-specific reason of at least 10 characters.')
      .max(1000),
    generator: z.string(),
    generatorIdentifier: z.string().trim().max(30),
  })
  .superRefine((v, c) => {
    if (v.applicability === 'REQUIRED') {
      if (!v.generator)
        c.addIssue({
          code: 'custom',
          path: ['generator'],
          message: 'Select an authorized generator.',
        });
      if (v.generatorIdentifier.length < 4)
        c.addIssue({
          code: 'custom',
          path: ['generatorIdentifier'],
          message: 'Enter the party GSTIN or transporter identifier.',
        });
    }
  });
type Write = (action: () => Promise<void>, success: string) => Promise<void>;
function DecisionForm({
  data,
  context,
  disabled,
  write,
}: {
  data: EwayRecord;
  context: EwayContext;
  disabled: boolean;
  write: Write;
}) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const id = useId();
  const [version] = useState(data.decision.version ?? 0);
  const form = useForm<z.infer<typeof decisionFields>>({
    resolver: zodResolver(decisionFields),
    defaultValues: {
      applicability:
        data.decision.applicability === 'NOT_REQUIRED'
          ? 'NOT_REQUIRED'
          : 'REQUIRED',
      reason: data.decision.reason ?? '',
      generator: data.decision.generator_business_id
        ? `${data.decision.generator_role}:${data.decision.generator_business_id}`
        : '',
      generatorIdentifier: data.decision.generator_identifier ?? '',
    },
  });
  const applicability = useWatch({
    control: form.control,
    name: 'applicability',
  });
  const stale = version !== (data.decision.version ?? 0);
  return (
    <form
      aria-label={vt('mbc2fda37e4ec')}
      className="flex flex-col gap-2"
      onSubmit={form.handleSubmit(async (v) => {
        const g = data.generators.find(
          (g) => `${g.role}:${g.businessId}` === v.generator,
        );
        if (v.applicability === 'REQUIRED' && !g) {
          form.setError('generator', {
            message: 'Refresh and select a currently authorized party.',
          });
          return;
        }
        await write(
          () =>
            ewayService.decide(context, {
              applicability: v.applicability,
              reason: v.reason,
              expectedVersion: version,
              ...(v.applicability === 'REQUIRED' && g
                ? {
                    generatorBusinessId: g.businessId,
                    generatorRole: g.role,
                    generatorIdentifier: v.generatorIdentifier,
                  }
                : {}),
            }),
          'Seller decision confirmed from API readback. Prior evidence is superseded if the decision changed.',
        );
      })}
    >
      <h4 className="font-semibold">{vt('m74d1b85b9db2')}</h4>
      <label htmlFor={`${id}-applies`}>{vt('m7f10b84023b3')}</label>
      <select
        id={`${id}-applies`}
        {...form.register('applicability')}
        disabled={disabled || stale}
      >
        <option value="REQUIRED">{vt('m4850b174b713')}</option>
        <option value="NOT_REQUIRED">{vt('m50edd9140d00')}</option>
      </select>
      <label htmlFor={`${id}-reason`}>{vt('mc8bbd2a5007d')}</label>
      <textarea
        id={`${id}-reason`}
        {...form.register('reason')}
        disabled={disabled || stale}
      />
      {form.formState.errors.reason && (
        <p role="alert">{workflowError(form.formState.errors.reason)}</p>
      )}
      {applicability === 'REQUIRED' && (
        <>
          <label htmlFor={`${id}-generator`}>{vt('m336f956572ab')}</label>
          <select
            id={`${id}-generator`}
            {...form.register('generator')}
            disabled={disabled || stale}
          >
            <option value="">{vt('ma39b55d6c2a3')}</option>
            {data.generators.map((g) => (
              <option
                key={`${g.role}:${g.businessId}`}
                value={`${g.role}:${g.businessId}`}
              >
                {g.role} · {g.name ?? g.businessId}
              </option>
            ))}
          </select>
          {form.formState.errors.generator && (
            <p role="alert">{form.formState.errors.generator.message}</p>
          )}
          <label htmlFor={`${id}-identifier`}>{vt('m1c09a73d737d')}</label>
          <Input
            id={`${id}-identifier`}
            {...form.register('generatorIdentifier')}
            disabled={disabled || stale}
          />
          {form.formState.errors.generatorIdentifier && (
            <p role="alert">
              {form.formState.errors.generatorIdentifier.message}
            </p>
          )}
        </>
      )}
      <p>
        {vt('mf94cf735ec0b')} {BRAND_CONFIG.name} {vt('mccf3e4eccc72')}
      </p>
      {stale && <p role="alert">{vt('mde2d15ecb959')}</p>}
      <Button
        type="submit"
        disabled={disabled || stale || form.formState.isSubmitting}
      >
        {vt('me8d8e9a869a6')}
      </Button>
    </form>
  );
}
function UploadForm({
  context,
  data,
  disabled,
  write,
  onUncertain,
  onTransferBusy,
  onIntentCreated,
}: {
  context: EwayContext;
  data: EwayRecord;
  disabled: boolean;
  write: Write;
  onUncertain: (message: string) => void;
  onTransferBusy: (value: boolean) => void;
  onIntentCreated: () => void;
}) {
  const vt = useWorkflowMessages();

  const id = useId();
  const [file, setFile] = useState<File | null>(null),
    [fileError, setFileError] = useState(''),
    [intent, setIntent] = useState<UploadIntent | null>(null),
    [stage, setStage] = useState<'idle' | 'intent' | 'uploaded'>('idle'),
    [localBusy, setLocalBusy] = useState(false),
    [confirmed, setConfirmed] = useState(false);
  const [version] = useState(data.decision.version!);
  const active = useRef({ active: true, busy: false });
  useEffect(() => {
    const current = active.current;
    current.active = true;
    return () => {
      current.active = false;
    };
  }, []);
  const form = useForm<BillFields>({
    resolver: zodResolver(billFields),
    defaultValues: {
      billNumber: '',
      invoiceReference: '',
      issuedAt: '',
      validUntil: '',
      vehicleNumber: '',
    },
  });
  const stale = version !== data.decision.version;
  const pending = data.bills.some(
    (b) =>
      b.status === 'UPLOAD_PENDING' &&
      b.decision_version === data.decision.version,
  );
  async function perform(fields: BillFields) {
    if (disabled || stale || !file || !confirmed || active.current.busy) return;
    const current = active.current;
    current.busy = true;
    setLocalBusy(true);
    onTransferBusy(true);
    setFileError('');
    let started = intent;
    try {
      checkFile(file);
      if (!started) {
        started = await ewayService.intent(context, fields, file, version);
        if (!current.active) return;
        setIntent(started);
        onIntentCreated();
        setStage('intent');
      }
      await ewayService.upload(context, started, file);
      if (!current.active) return;
      setStage('uploaded');
      await write(
        () => ewayService.complete(context, started!.billId),
        'Evidence completion confirmed; independent manual review pending.',
      );
    } catch (e) {
      if (current.active) {
        const message =
          e instanceof Error ? e.message : 'Upload could not be confirmed.';
        setFileError(message);
        if (!started) {
          onIntentCreated();
          onUncertain(
            'Upload intent outcome is unknown. Refresh and inspect pending evidence before creating another intent.',
          );
        }
      }
    } finally {
      current.busy = false;
      onTransferBusy(false);
      if (current.active) setLocalBusy(false);
    }
  }
  return (
    <form
      aria-label={vt('m28a2dbc9ce50')}
      className="flex flex-col gap-2 rounded border p-3"
      onSubmit={(event) => void form.handleSubmit(perform)(event)}
    >
      <h4 className="font-semibold">{vt('mf188c2525f1f')}</h4>
      <p>
        {vt('mdd6857752310')}
        {BRAND_CONFIG.name} {vt('mf134bbce931c')}
      </p>
      {(
        [
          'billNumber',
          'invoiceReference',
          'issuedAt',
          'validUntil',
          'vehicleNumber',
        ] as const
      ).map((name, i) => (
        <div key={name}>
          <label htmlFor={`${id}-${name}`}>
            {
              [
                '12-digit portal bill number',
                'Invoice reference',
                'Portal issued time (your local timezone)',
                'Portal valid-until time (your local timezone)',
                'Portal vehicle registration',
              ][i]
            }
          </label>
          <Input
            id={`${id}-${name}`}
            type={
              name === 'issuedAt' || name === 'validUntil'
                ? 'datetime-local'
                : 'text'
            }
            {...form.register(name)}
            disabled={disabled || localBusy || stale || Boolean(intent)}
          />
          {form.formState.errors[name] && (
            <p role="alert">{form.formState.errors[name]?.message}</p>
          )}
        </div>
      ))}
      <label htmlFor={`${id}-file`}>{vt('m6340af9a3fd4')}</label>
      <Input
        id={`${id}-file`}
        type="file"
        accept="application/pdf,image/jpeg,image/png"
        disabled={disabled || localBusy || stale || Boolean(intent)}
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          setConfirmed(false);
          setFile(null);
          setFileError('');
          if (chosen)
            try {
              checkFile(chosen);
              setFile(chosen);
            } catch (error) {
              setFileError((error as Error).message);
            }
        }}
      />
      <label className="flex gap-2">
        <input
          type="checkbox"
          checked={confirmed}
          disabled={disabled || localBusy || stale || Boolean(intent)}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        {vt('m2165fc32287a')}
        {BRAND_CONFIG.name} {vt('ma892e39c7212')}
      </label>
      {fileError && <p role="alert">{fileError}</p>}
      {stale && <p role="alert">{vt('m7a6f242381a2')}</p>}
      {pending && !intent && <p>{vt('mcb80e0658c15')}</p>}
      <Button
        type="submit"
        disabled={
          disabled ||
          localBusy ||
          stale ||
          !file ||
          !confirmed ||
          (pending && !intent) ||
          stage === 'uploaded'
        }
      >
        {localBusy
          ? vt('m8b9f1bb5c173')
          : intent
            ? vt('m90939482dcb2')
            : vt('m4c4abb1815ce')}
      </Button>
      {intent && (
        <p>
          {vt('m0ca403258906')} {intent.billId}
          {vt('m8b991639bfe1')}
        </p>
      )}
    </form>
  );
}
function CancellationForm({
  disabled,
  cancel,
}: {
  disabled: boolean;
  cancel: (reason: string) => Promise<void>;
}) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const id = useId();
  const form = useForm<{ reason: string }>({
    resolver: zodResolver(
      z.object({
        reason: z
          .string()
          .trim()
          .min(
            10,
            'Describe the reported portal cancellation in at least 10 characters.',
          )
          .max(1000),
      }),
    ),
    defaultValues: { reason: '' },
  });
  return (
    <form
      aria-label={vt('m11c659eaf851')}
      onSubmit={form.handleSubmit((v) => cancel(v.reason))}
      className="flex flex-col gap-2"
    >
      <label htmlFor={id}>{vt('m7708766a5439')}</label>
      <Input id={id} {...form.register('reason')} disabled={disabled} />
      {form.formState.errors.reason && (
        <p role="alert">{workflowError(form.formState.errors.reason)}</p>
      )}
      <p>
        {vt('m43b95a341a70')} {BRAND_CONFIG.name}
        {vt('md0727f34c67b')}
      </p>
      <Button
        variant="outline"
        disabled={disabled || form.formState.isSubmitting}
        type="submit"
      >
        {vt('m4ffb4f8e5d1e')}
      </Button>
    </form>
  );
}
function EvidenceDownload({
  context,
  billId,
}: {
  context: EwayContext;
  billId: string;
}) {
  const workflowError = useWorkflowError();
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const [file, setFile] = useState<{ url: string; type: string } | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const active = useRef({ active: true, url: '', busy: false });
  useEffect(() => {
    const current = active.current;
    current.active = true;
    return () => {
      current.active = false;
      if (current.url) URL.revokeObjectURL(current.url);
    };
  }, []);
  async function prepare() {
    const current = active.current;
    if (current.busy) return;
    current.busy = true;
    setBusy(true);
    setError('');
    try {
      const blob = await ewayService.file(context, billId);
      if (!current.active) return;
      if (current.url) URL.revokeObjectURL(current.url);
      current.url = URL.createObjectURL(blob);
      setFile({ url: current.url, type: blob.type });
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
        {vt('mdfd77af7b9b4')}
      </Button>
      {file && (
        <a
          className="ml-3 underline"
          href={file.url}
          download={`vt-party-eway-${billId}.${file.type === 'application/pdf' ? 'pdf' : file.type === 'image/png' ? 'png' : 'jpg'}`}
        >
          {vt('m70b3e5522a43')}
        </a>
      )}
      {error && <p role="alert">{workflowError(error)}</p>}
    </div>
  );
}
