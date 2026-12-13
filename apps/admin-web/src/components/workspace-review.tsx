'use client';
import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@vt/ui/components/button';
import { Textarea } from '@vt/ui/components/textarea';
import { NativeSelect } from '@vt/ui/components/native-select';
import { PageHeading, Panel, usePlatformStaff } from './platform-shell';
import { DocumentEvidence } from './document-evidence';
import { usePlatformRecord } from '@/lib/record';
import { safePlatformWrite } from '@/lib/safe-write';
import {
  isDefinitiveReviewError,
  hasPendingReview,
} from '@/lib/document-reviews';
import { readable } from './workspace-queue';
interface Detail {
  id: string;
  consignment_id: string;
  consignment_ref: string;
  status: string;
  version?: number;
  overall?: number;
  comment?: string;
  subject_name?: string;
  reviewer_name?: string;
  bill_number?: string;
  invoice_reference?: string;
  vehicle_number?: string;
  submitted_by?: string;
  valid_until?: string;
  decision_version?: number;
  current_decision_version?: number;
  applicability?: string;
  signedReadUrl?: string;
  evidence_mime?: string;
  evidence_size?: number;
  expiresInSeconds?: number;
  events?: Record<string, unknown>[];
  revisions?: Record<string, unknown>[];
}
export function WorkspaceReview({ kind }: { kind: 'eway' | 'ratings' }) {
  const { id } = useParams<{ id: string }>(),
    staff = usePlatformStaff();
  const result = usePlatformRecord<Detail>(`/${kind}/${id}`),
    data = result.data;
  const [decision, setDecision] = useState(
      kind === 'eway' ? 'MANUALLY_REVIEWED' : 'HIDDEN',
    ),
    [reason, setReason] = useState(''),
    [confirmed, setConfirmed] = useState(false),
    [busy, setBusy] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [readyRecord, setReadyRecord] = useState<Detail | null>(null),
    [expiredRecord, setExpiredRecord] = useState<Detail | null>(null);
  const ready = readyRecord === data,
    expired = expiredRecord === data;
  const previewReady = useCallback(() => setReadyRecord(data), [data]);
  const previewFailed = useCallback(() => setReadyRecord(null), []);
  useEffect(() => {
    if (!data?.signedReadUrl) return;
    const timer = setTimeout(
      () => {
        setExpiredRecord(data);
        setReadyRecord(null);
      },
      Math.min(data.expiresInSeconds ?? 300, 300) * 1000,
    );
    return () => clearTimeout(timer);
  }, [data]);
  const operationPath =
    kind === 'eway' && data
      ? `/eway/${data.consignment_id}/${id}/review`
      : `/ratings/${id}/moderation`;
  useEffect(() => {
    let live = true;
    void hasPendingReview(staff.userId, operationPath, 'operation')
      .then((value) => {
        if (live) setPending(value);
      })
      .catch(() => {
        if (live)
          setError(
            'Retry storage unavailable. Enable storage before deciding.',
          );
      });
    return () => {
      live = false;
    };
  }, [staff.userId, operationPath]);
  const recovering = uncertain || pending;
  const blocked =
    kind === 'eway' &&
    data &&
    (data.submitted_by === staff.userId ||
      (!recovering && data.status !== 'PARTY_SUPPLIED') ||
      (!recovering && data.applicability !== 'REQUIRED') ||
      (!recovering &&
        data.current_decision_version !== data.decision_version) ||
      (!recovering &&
        decision === 'MANUALLY_REVIEWED' &&
        (!ready || expired || new Date(data.valid_until!) <= new Date())));
  async function submit() {
    if (!data || !confirmed || blocked) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const path =
        kind === 'eway'
          ? `/eway/${data.consignment_id}/${id}/review`
          : `/ratings/${id}/moderation`;
      await safePlatformWrite(
        staff.userId,
        path,
        kind === 'eway'
          ? { decision, note: reason.trim() }
          : {
              status: decision,
              reason: reason.trim(),
              expectedVersion: data.version,
            },
      );
      setUncertain(false);
      setPending(false);
      setReason('');
      setConfirmed(false);
      setMessage(
        'Decision recorded. Reloading current state; no official authenticity or commercial outcome is implied.',
      );
      result.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Decision failed');
      setUncertain(!isDefinitiveReviewError(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Link className="underline" href={`/review-desk/${kind}`}>
        Back to queue
      </Link>
      <PageHeading
        eyebrow="Independent staff decision"
        title={kind === 'eway' ? 'Party e-way evidence' : 'Rating moderation'}
        description={
          kind === 'eway'
            ? 'Human review of party-supplied evidence, not government verification or bill issuance.'
            : 'Moderation changes public visibility only; every decision preserves a reasoned revision.'
        }
      />
      {result.loading && <p role="status">Loading current record…</p>}
      {result.error && <p role="alert">{result.error}</p>}
      <Button
        variant="outline"
        disabled={busy || uncertain}
        onClick={result.reload}
      >
        Reload current record
      </Button>
      {data && (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <Panel>
            <h2 className="font-bold">{data.consignment_ref}</h2>
            <Link
              className="underline"
              href={`/records/consignment/${data.consignment_id}`}
            >
              Open shipment workspace
            </Link>
            <dl className="mt-4 space-y-2">
              {[
                'status',
                'bill_number',
                'invoice_reference',
                'vehicle_number',
                'valid_until',
                'subject_name',
                'reviewer_name',
                'overall',
                'version',
                'comment',
              ].map((key) => {
                const value = data[key as keyof Detail];
                return value !== undefined ? (
                  <div key={key}>
                    <dt className="text-muted-foreground text-sm">
                      {readable(key)}
                    </dt>
                    <dd className="break-words whitespace-pre-wrap">
                      {readable(value)}
                    </dd>
                  </div>
                ) : null;
              })}
            </dl>
            {kind === 'eway' && data.signedReadUrl && !expired && (
              <DocumentEvidence
                url={data.signedReadUrl}
                mimeType={data.evidence_mime!}
                sizeLimit={Number(data.evidence_size)}
                onReady={previewReady}
                onFailure={previewFailed}
              />
            )}{' '}
            {expired && (
              <p role="alert">
                Private preview expired. Reload before reviewing.
              </p>
            )}
            <h3 className="mt-5 font-semibold">History</h3>
            {(data.events ?? data.revisions ?? []).map((event, index) => (
              <p key={index} className="mt-2 text-sm whitespace-pre-wrap">
                {Object.entries(event)
                  .map(
                    ([key, value]) =>
                      `${readable(key)}: ${typeof value === 'object' ? JSON.stringify(value) : readable(value)}`,
                  )
                  .join(' · ')}
              </p>
            ))}
          </Panel>
          <Panel>
            <h2 className="font-bold">Record a decision</h2>
            <fieldset disabled={busy || uncertain} className="mt-4 space-y-4">
              <label className="block">
                Decision
                <NativeSelect
                  aria-label="Decision"
                  value={decision}
                  onChange={(e) => {
                    setDecision(e.target.value);
                    setConfirmed(false);
                  }}
                >
                  {(kind === 'eway'
                    ? ['MANUALLY_REVIEWED', 'REJECTED']
                    : ['HIDDEN', 'PUBLISHED']
                  ).map((x) => (
                    <option key={x} value={x}>
                      {readable(x)}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className="block">
                Reason
                <Textarea
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setConfirmed(false);
                  }}
                  minLength={kind === 'eway' ? 10 : 5}
                  maxLength={kind === 'eway' ? 1000 : 500}
                />
              </label>
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                I confirm this exact decision for this current record.
              </label>
            </fieldset>
            {blocked && (
              <p className="mt-3" role="alert">
                Decision unavailable: check independent reviewer, current
                applicability/status, evidence preview and expiry.
              </p>
            )}
            {recovering && (
              <p className="mt-3" role="alert">
                Outcome unknown. Retry this unchanged action with its original
                key; conflicting edits are blocked.
              </p>
            )}
            {error && (
              <p className="mt-3 text-red-700" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="mt-3" role="status">
                {message}
              </p>
            )}
            <Button
              className="mt-4"
              disabled={
                busy ||
                !!blocked ||
                !confirmed ||
                reason.trim().length < (kind === 'eway' ? 10 : 5)
              }
              onClick={() => {
                void submit();
              }}
            >
              {busy
                ? 'Saving…'
                : recovering
                  ? 'Retry exact decision'
                  : 'Confirm decision'}
            </Button>
          </Panel>
        </div>
      )}
    </>
  );
}
