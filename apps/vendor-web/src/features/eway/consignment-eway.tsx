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
      aria-label="Party-issued e-way record"
      className="mt-4 flex flex-col gap-3 rounded border p-4"
    >
      <h3 className="font-semibold">Party-issued e-way record</h3>
      <p>
        {BRAND_CONFIG.name} records a bill issued by an authorized party on the
        government portal. {BRAND_CONFIG.name} does not issue a bill or verify
        government authenticity. Applicability is the seller’s responsibility.
      </p>
      <Button
        variant="outline"
        disabled={busy || transferBusy || query.isFetching}
        onClick={() => void refresh()}
      >
        Refresh e-way record
      </Button>
      {query.isPending ? (
        <p role="status">Loading private e-way record…</p>
      ) : query.isError ? (
        <p role="alert">{query.error.message}</p>
      ) : data ? (
        <>
          <p>
            Seller decision:{' '}
            <strong>{data.decision.applicability.replaceAll('_', ' ')}</strong>{' '}
            · Decision version: {data.decision.version ?? 'None'}
          </p>
          {data.decision.reason && <p>Seller reason: {data.decision.reason}</p>}
          <p>
            Named generator:{' '}
            {data.generators.find(
              (g) =>
                g.businessId === data.decision.generator_business_id &&
                g.role === data.decision.generator_role,
            )?.name ??
              data.decision.generator_business_id ??
              'None'}{' '}
            · Role: {data.decision.generator_role ?? 'None'}
          </p>
          {data.decision.generator_identifier && (
            <p>
              Party-declared GSTIN / transporter identifier:{' '}
              {data.decision.generator_identifier} (not independently validated)
            </p>
          )}
          <p>
            {data.gateEnabled
              ? 'Server e-way gating is enabled; all pickup/departure checks still apply.'
              : 'Server e-way gating is currently disabled. This record does not prove pickup or departure readiness.'}
          </p>
          <p>
            Assigned vehicle:{' '}
            {data.assignedVehicles.length
              ? data.assignedVehicles.join(', ')
              : 'Not recorded; vehicle match cannot be established.'}
          </p>
          {!seller && (
            <p>
              Only this Seller business owner can record applicability. Buyers
              can read; only the named generator business can supply evidence.
            </p>
          )}
          {closed && (
            <p>
              Closed shipment: decision and new upload controls are read-only.
              Existing evidence and reported cancellation remain history.
            </p>
          )}
          {data.pickupStarted && (
            <p>Pickup handover started: applicability changes are locked.</p>
          )}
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
          <h4 className="font-semibold">Private evidence history</h4>
          {!data.bills.length && (
            <p>
              No portal evidence recorded. Required evidence is not satisfied by
              a bill number alone.
            </p>
          )}
          {data.bills.map((bill) => (
            <article
              key={bill.id}
              className="flex flex-col gap-2 rounded border p-3"
            >
              <p>
                Bill {bill.bill_number} · Invoice {bill.invoice_reference} ·
                Decision {bill.decision_version}
              </p>
              <p role="status">{billCondition(data, bill)}</p>
              <p>
                Vehicle: {bill.vehicle_number} · Issued: {bill.issued_at} ·
                Valid until: {bill.valid_until}
              </p>
              <p>
                Recorded {bill.created_at}.{' '}
                {bill.reviewed_at
                  ? `Human review ${bill.reviewed_at}: ${bill.review_note ?? 'No note'}`
                  : 'No independent manual review recorded.'}
              </p>
              <p>Party supplied; never government verified.</p>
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
                    Check completion of pending bill {bill.bill_number}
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
            <summary>E-way audit events (latest {data.events.length})</summary>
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
      {error && <p role="alert">{error}</p>}
      {uncertain && (
        <p>
          Outcome is unconfirmed. Refresh and inspect the record before another
          write. A replacement intent cancels prior current evidence; never
          retry it blindly.
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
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
      aria-label="Seller e-way applicability"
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
      <h4 className="font-semibold">Seller applicability decision</h4>
      <label htmlFor={`${id}-applies`}>Applicability</label>
      <select
        id={`${id}-applies`}
        {...form.register('applicability')}
        disabled={disabled || stale}
      >
        <option value="REQUIRED">Required</option>
        <option value="NOT_REQUIRED">Not required — explicit reason</option>
      </select>
      <label htmlFor={`${id}-reason`}>
        Shipment-specific applicability reason
      </label>
      <textarea
        id={`${id}-reason`}
        {...form.register('reason')}
        disabled={disabled || stale}
      />
      {form.formState.errors.reason && (
        <p role="alert">{form.formState.errors.reason.message}</p>
      )}
      {applicability === 'REQUIRED' && (
        <>
          <label htmlFor={`${id}-generator`}>Authorized portal generator</label>
          <select
            id={`${id}-generator`}
            {...form.register('generator')}
            disabled={disabled || stale}
          >
            <option value="">Select participating business</option>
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
          <label htmlFor={`${id}-identifier`}>
            Generator GSTIN / transporter identifier
          </label>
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
        Changing this decision cancels existing current {BRAND_CONFIG.name}{' '}
        evidence. It does not cancel or change a bill on the government portal.
      </p>
      {stale && (
        <p role="alert">
          Decision changed elsewhere. Refresh explicitly before replacing it.
        </p>
      )}
      <Button
        type="submit"
        disabled={disabled || stale || form.formState.isSubmitting}
      >
        Record seller e-way decision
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
      aria-label="Supply portal-issued e-way evidence"
      className="flex flex-col gap-2 rounded border p-3"
      onSubmit={(event) => void form.handleSubmit(perform)(event)}
    >
      <h4 className="font-semibold">Supply portal-issued evidence</h4>
      <p>
        Only the named generator business can upload. Obtain the real bill from
        the authorized portal user first. Replacing evidence cancels the current
        {BRAND_CONFIG.name} record and requires independent manual review again.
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
      <label htmlFor={`${id}-file`}>
        Private portal evidence file (PDF, JPEG or PNG, up to 10 MiB)
      </label>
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
        I am supplying an actual portal-issued bill; this replaces any current
        {BRAND_CONFIG.name} evidence and is not government verification.
      </label>
      {fileError && <p role="alert">{fileError}</p>}
      {stale && (
        <p role="alert">
          Decision changed. Refresh the entire record and reopen the upload
          form.
        </p>
      )}
      {pending && !intent && (
        <p>
          A pending upload already exists. Use its completion action below, or
          report its cancellation before starting a replacement.
        </p>
      )}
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
          ? 'Uploading private evidence…'
          : intent
            ? 'Retry same private file upload'
            : 'Upload portal evidence and record completion'}
      </Button>
      {intent && (
        <p>
          Current in-memory upload: {intent.billId}. Fields are pinned. A
          refresh/reload does not imply this evidence was completed.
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
      aria-label="Report portal cancellation"
      onSubmit={form.handleSubmit((v) => cancel(v.reason))}
      className="flex flex-col gap-2"
    >
      <label htmlFor={id}>
        Reported portal cancellation / invalidation reason
      </label>
      <Input id={id} {...form.register('reason')} disabled={disabled} />
      {form.formState.errors.reason && (
        <p role="alert">{form.formState.errors.reason.message}</p>
      )}
      <p>
        This records a report in {BRAND_CONFIG.name}. An authorized portal user
        must handle official cancellation separately.
      </p>
      <Button
        variant="outline"
        disabled={disabled || form.formState.isSubmitting}
        type="submit"
      >
        Record reported portal cancellation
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
        Prepare private e-way evidence
      </Button>
      {file && (
        <a
          className="ml-3 underline"
          href={file.url}
          download={`vt-party-eway-${billId}.${file.type === 'application/pdf' ? 'pdf' : file.type === 'image/png' ? 'png' : 'jpg'}`}
        >
          Download party-supplied evidence
        </a>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
