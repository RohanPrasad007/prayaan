'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { reviewReturn, subjectReviewLink } from '@/lib/review-navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@vt/ui/components/button';
import { Badge } from '@vt/ui/components/badge';
import { Alert, AlertDescription } from '@vt/ui/components/alert';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSet,
  FieldLegend,
} from '@vt/ui/components/field';
import { Input } from '@vt/ui/components/input';
import { Textarea } from '@vt/ui/components/textarea';
import {
  NativeSelect,
  NativeSelectOption,
} from '@vt/ui/components/native-select';
import { PageHeading, Panel } from '@/components/platform-shell';
import { platformFetch, PlatformError, shortDate } from '@/lib/platform';
import { DocumentEvidence } from '@/components/document-evidence';
import {
  decisionLabels,
  documentSnapshot,
  evidenceUrl,
  hasPendingReview,
  indiaToday,
  isDefinitiveReviewError,
  isDocumentId,
  kindLabel,
  loadDocument,
  reviewAttempt,
  reviewInput,
  type DocumentDetail,
  type DocumentKind,
  type ReviewDecision,
} from '@/lib/document-reviews';

export function DocumentReview({
  kind,
  id,
  actor,
  embedded = false,
  onSaved,
  onActivity,
}: {
  kind: DocumentKind;
  id: string;
  actor: string;
  embedded?: boolean;
  onSaved?: () => void;
  onActivity?: (id: string, active: boolean) => void;
}) {
  const navigation = useSearchParams();
  const queueReturn = reviewReturn(
    navigation.get('returnTo'),
    '/document-reviews',
  );
  const fieldId = (name: string) => (embedded ? `${id}-${name}` : name);
  const [record, setRecord] = useState<DocumentDetail | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [pending, setPending] = useState(false);
  const [expired, setExpired] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [previewLoaded, setPreviewLoaded] = useState(false);
  const [decision, setDecision] = useState<ReviewDecision>('MANUALLY_REVIEWED');
  const [checks, setChecks] = useState('');
  const [reason, setReason] = useState('');
  const [expiry, setExpiry] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const onEvidenceReady = useCallback(() => setPreviewLoaded(true), []);
  const onEvidenceFailure = useCallback(() => {
    setPreviewFailed(true);
    setPreviewLoaded(false);
    setConfirmed(false);
  }, []);
  const live = useRef(false);
  const submitting = useRef(false);
  const generation = useRef(0);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      const version = ++generation.current;
      setLoading(true);
      setRecord(null);
      setConfirmed(false);
      setExpired(false);
      setPreviewFailed(false);
      setPreviewLoaded(false);
      setError('');
      try {
        const [data, unresolved] = await Promise.all([
          loadDocument(kind, id, signal),
          hasPendingReview(actor, kind, id),
        ]);
        if (
          live.current &&
          version === generation.current &&
          !signal?.aborted
        ) {
          setRecord(data);
          setPending(unresolved);
        }
      } catch (caught) {
        if (live.current && version === generation.current && !signal?.aborted)
          setError(
            caught instanceof Error ? caught.message : 'Document unavailable',
          );
      } finally {
        if (live.current && version === generation.current) setLoading(false);
      }
    },
    [kind, id, actor],
  );
  useEffect(() => {
    live.current = true;
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(controller.signal);
    });
    return () => {
      live.current = false;
      controller.abort();
    };
  }, [load]);
  useEffect(() => {
    if (!record?.expiresInSeconds) return;
    const timer = setTimeout(() => {
      setExpired(true);
      setConfirmed(false);
    }, record.expiresInSeconds * 1000);
    return () => clearTimeout(timer);
  }, [record]);
  useEffect(() => {
    onActivity?.(id, busy || loading || unknown || pending);
  }, [id, busy, loading, unknown, pending, onActivity]);
  const url = record && evidenceUrl(record);
  const image =
    record &&
    ['image/jpeg', 'image/png', 'image/webp'].includes(record.mimeType);
  const pdf = record?.mimeType === 'application/pdf';
  const preview = Boolean(url && (image || pdf) && !expired && !previewFailed);
  const latest = record?.reviews[0];
  const restriction = !record
    ? ''
    : record.reviewState?.isLatestSubmission === false && !pending && !unknown
      ? 'This is historical evidence. Open the current replacement submission before recording a new decision.'
      : !record.submittedByAuthUserId
        ? 'This legacy submission has no recorded submitter. Request a fresh upload.'
        : record.submittedByAuthUserId === actor
          ? 'You submitted this document. Another admin must review it.'
          : latest?.decision === 'SUSPECTED_FORGERY' &&
              latest.reviewer_user_id === actor &&
              !pending &&
              !unknown
            ? 'Another admin must resolve the suspected-forgery decision you recorded.'
            : !record.uploadedAt ||
                record.status !==
                  (kind === 'DRIVER_ASSET' ? 'READY' : 'PENDING_REVIEW')
              ? 'This evidence is no longer submitted for review. Request a current upload.'
              : '';
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (
      submitting.current ||
      !record ||
      restriction ||
      !preview ||
      !previewLoaded ||
      !confirmed
    )
      return;
    submitting.current = true;
    onActivity?.(id, true);
    setBusy(true);
    setError('');
    setMessage('');
    let attempt: Awaited<ReturnType<typeof reviewAttempt>> | undefined;
    let sent = false;
    try {
      const input = reviewInput(
        decision,
        checks,
        reason,
        expiry,
        record.validUntil,
        pending || unknown,
      );
      attempt = await reviewAttempt(actor, kind, id, input);
      if (!live.current) return;
      // A reply may have been lost. Same-key retry must reach the idempotency layer even if history changed.
      if (!unknown && !attempt.reused) {
        const current = await loadDocument(kind, id);
        if (!live.current) return;
        if (documentSnapshot(current) !== documentSnapshot(record)) {
          attempt.clear();
          throw new Error(
            'This document or its review history changed. Refresh evidence and inspect the new state before submitting.',
          );
        }
      }
      if (!live.current) return;
      sent = true;
      const saved = await platformFetch<{
        data: {
          id: string;
          decision: ReviewDecision;
          officialVerification: false;
        };
      }>(`/document-reviews/${kind}/${id}`, {
        method: 'POST',
        headers: { 'idempotency-key': attempt.key },
        body: JSON.stringify(input),
      });
      if (
        !saved.data ||
        !isDocumentId(saved.data.id) ||
        saved.data.decision !== input.decision ||
        saved.data.officialVerification !== false
      )
        throw new Error('Could not confirm the review response.');
      attempt.clear();
      if (!live.current) return;
      setUnknown(false);
      setPending(false);
      setChecks('');
      setReason('');
      setExpiry('');
      setConfirmed(false);
      setMessage(
        input.decision === 'MANUALLY_REVIEWED'
          ? 'Manual review saved. Entity approval is a separate decision; no official verification was performed.'
          : input.decision === 'REJECTED'
            ? 'Rejection saved. The owner can see the reason and upload replacement evidence.'
            : 'Suspected-forgery decision saved. Another Admin must independently resolve it.',
      );
      await load();
      onSaved?.();
    } catch (caught) {
      if (!sent && attempt && !attempt.reused) attempt.clear();
      if (!live.current) return;
      if (sent && !isDefinitiveReviewError(caught)) setUnknown(true);
      else if (sent) {
        attempt?.clear();
        setUnknown(false);
        setPending(false);
      }
      if (
        caught instanceof PlatformError &&
        [401, 403].includes(caught.status)
      ) {
        setRecord(null);
        setConfirmed(false);
      }
      setError(
        caught instanceof Error
          ? caught.message
          : 'Review could not be confirmed',
      );
    } finally {
      if (!sent && attempt && !attempt.reused) attempt.clear();
      submitting.current = false;
      if (live.current) setBusy(false);
    }
  }
  return (
    <>
      {!embedded && (
        <>
          <Link href={queueReturn} className="mb-5 inline-block underline">
            ← Document Review queue
          </Link>
          <PageHeading
            eyebrow={kindLabel(kind)}
            title={
              record?.documentType.replaceAll('_', ' ') ||
              'Review submitted document'
            }
            description="Decisions are append-only. Review the actual evidence independently and record what you checked. No government or issuer verification is performed."
          />
        </>
      )}
      <div className="flex flex-col gap-5">
        <div>
          <Button
            variant="outline"
            disabled={busy || loading}
            onClick={() => {
              setMessage('');
              void load();
            }}
          >
            Refresh evidence
          </Button>
        </div>
        {loading && <p role="status">Loading private evidence…</p>}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {message && (
          <Alert role="status">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        )}
        {(unknown || pending) && (
          <Alert>
            <AlertDescription>
              The result is unresolved. Keep this decision unchanged and retry
              it with the same key. A refresh does not authorize a new decision.
              After a reload, re-enter the exact original decision; only opaque
              retry keys and hashes are retained.
            </AlertDescription>
          </Alert>
        )}
        {record && (
          <>
            {embedded && latest && (
              <div role="status">
                <p className="font-semibold">
                  {decisionLabels[latest.decision]}
                </p>
                <p className="break-words whitespace-pre-wrap">
                  {latest.reason}
                </p>
              </div>
            )}
            {!embedded && (
              <>
                <Panel>
                  <h2 className="mb-4 font-semibold">
                    Current decision and approval
                  </h2>
                  <p className="font-semibold">
                    {latest
                      ? decisionLabels[latest.decision]
                      : 'Awaiting independent manual review'}
                    {latest?.decision === 'MANUALLY_REVIEWED' &&
                    ((latest.expires_on &&
                      latest.expires_on.slice(0, 10) < indiaToday()) ||
                      (record.validUntil &&
                        record.validUntil.slice(0, 10) < indiaToday()))
                      ? ' · Expired'
                      : ''}
                  </p>
                  {latest && (
                    <>
                      <p className="mt-2 break-words whitespace-pre-wrap">
                        {latest.reason}
                      </p>
                      <p className="mt-2 text-sm">
                        Reviewed {shortDate(latest.created_at)} · Review expiry
                        (India):{' '}
                        {latest.expires_on?.slice(0, 10) || 'Not applicable'}
                      </p>
                    </>
                  )}
                  <p className="mt-2">
                    {record.reviewState?.isLatestSubmission === false
                      ? 'Historical submission: inspect the replacement before entity approval.'
                      : 'Current submission'}
                  </p>
                  <p className="mt-2">
                    Entity approval:{' '}
                    {record.reviewState?.entityApproval.status ||
                      'Unavailable; open entity review to check'}
                  </p>
                  {record.reviewState?.entityApproval.blockers.length ? (
                    <ul className="mt-2 list-inside list-disc text-sm">
                      {record.reviewState.entityApproval.blockers.map(
                        (blocker) => (
                          <li key={blocker}>{blocker.replaceAll('_', ' ')}</li>
                        ),
                      )}
                    </ul>
                  ) : null}
                  <Link
                    className="mt-3 inline-block underline"
                    href={subjectReviewLink(
                      kind === 'DRIVER_ASSET' ? 'DRIVER' : 'VEHICLE',
                      record.subjectId,
                      queueReturn,
                      record.id,
                    )}
                  >
                    Open complete subject review and this document
                  </Link>
                  <p className="text-muted-foreground mt-2 text-sm">
                    Manual inspection only. A passing document decision does not
                    approve the vehicle or Driver.
                  </p>
                </Panel>
              </>
            )}
            <details open={!embedded}>
              <summary className="cursor-pointer font-semibold">
                Submission details
              </summary>
              <Panel>
                <h2 className="mb-4 font-semibold">Submission metadata</h2>
                <dl className="grid gap-4 text-sm sm:grid-cols-2">
                  {Object.entries({
                    'Document ID': record.id,
                    'Subject ID': record.subjectId,
                    'Business ID': record.ownerBusinessId || 'Not linked',
                    'Submission status': record.status,
                    'Submitted by':
                      record.submittedByAuthUserId || 'Not recorded',
                    Uploaded: shortDate(record.uploadedAt),
                    'Media type': record.mimeType,
                    'Upload size / limit (bytes)': String(record.sizeBytes),
                    'Document valid until':
                      record.validUntil?.slice(0, 10) || 'Not declared',
                  }).map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="break-all">{value}</dd>
                    </div>
                  ))}
                </dl>
              </Panel>
            </details>
            <Panel>
              <h2 className="mb-3 font-semibold">Private evidence preview</h2>
              <p className="text-muted-foreground mb-4 text-sm">
                Short-lived access, at most five minutes. Do not copy, share or
                record the document image or signed link.
              </p>
              {preview ? (
                <DocumentEvidence
                  url={url!}
                  mimeType={record.mimeType}
                  sizeLimit={record.sizeBytes}
                  onReady={onEvidenceReady}
                  onFailure={onEvidenceFailure}
                />
              ) : (
                <Alert>
                  <AlertDescription>
                    {record.previewError
                      ? 'Private storage is temporarily unavailable. The decision shown above remains recorded; renew the preview before reviewing.'
                      : expired
                        ? 'Evidence access expired. Refresh evidence before reviewing.'
                        : 'Evidence cannot be previewed safely. Refresh or request a supported image/PDF upload; do not approve unseen evidence.'}
                    <Button
                      type="button"
                      variant="outline"
                      className="mt-3"
                      disabled={busy || loading}
                      onClick={() => void load()}
                    >
                      Renew private preview
                    </Button>
                  </AlertDescription>
                </Alert>
              )}
            </Panel>
            <details open={!embedded}>
              <summary className="cursor-pointer font-semibold">
                Review history
              </summary>
              <Panel>
                <h2 className="mb-4 font-semibold">Review history</h2>
                <p className="text-muted-foreground mb-4 text-sm">
                  Latest 25 decisions, newest first. A passing decision can
                  expire; it does not by itself prove all required documents are
                  ready.
                </p>
                {record.reviews.length ? (
                  <ol className="flex flex-col gap-4">
                    {record.reviews.map((review) => (
                      <li
                        key={review.id}
                        className="flex flex-col gap-2 rounded-md border p-4"
                      >
                        <div>
                          <Badge
                            variant={
                              review.decision === 'SUSPECTED_FORGERY'
                                ? 'destructive'
                                : 'secondary'
                            }
                          >
                            {decisionLabels[review.decision]}
                          </Badge>
                        </div>
                        <p className="text-sm break-words whitespace-pre-wrap">
                          {review.reason}
                        </p>
                        <ul className="list-inside list-disc text-sm">
                          {review.checks_performed.map((check, index) => (
                            <li key={index}>{check}</li>
                          ))}
                        </ul>
                        <p className="text-muted-foreground text-xs break-all">
                          Reviewer {review.reviewer_user_id} ·{' '}
                          {shortDate(review.created_at)} · Expires{' '}
                          {review.expires_on?.slice(0, 10) || 'Not applicable'}
                        </p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p>No manual decisions recorded.</p>
                )}
              </Panel>
            </details>
            <Panel>
              <h2 className="mb-5 font-semibold">
                Record an independent decision
              </h2>
              {restriction ? (
                <Alert>
                  <AlertDescription>{restriction}</AlertDescription>
                </Alert>
              ) : (
                <form onSubmit={submit}>
                  <FieldSet disabled={busy || !preview || !previewLoaded}>
                    <FieldLegend className="sr-only">
                      Manual review decision
                    </FieldLegend>
                    <FieldGroup>
                      <Field>
                        <FieldLabel htmlFor={fieldId('review-decision')}>
                          Decision
                        </FieldLabel>
                        <NativeSelect
                          id={fieldId('review-decision')}
                          disabled={unknown}
                          value={decision}
                          onChange={(event) => {
                            setDecision(event.target.value as ReviewDecision);
                            setConfirmed(false);
                          }}
                        >
                          <NativeSelectOption value="MANUALLY_REVIEWED">
                            Approve manual review
                          </NativeSelectOption>
                          <NativeSelectOption value="REJECTED">
                            Reject
                          </NativeSelectOption>
                          <NativeSelectOption value="SUSPECTED_FORGERY">
                            Suspected forgery
                          </NativeSelectOption>
                        </NativeSelect>
                        <FieldDescription>
                          Approval records human inspection only. Suspected
                          forgery requires resolution by another admin.
                        </FieldDescription>
                      </Field>
                      <Field>
                        <FieldLabel htmlFor={fieldId('review-checks')}>
                          Checks actually performed
                        </FieldLabel>
                        <Textarea
                          id={fieldId('review-checks')}
                          required
                          rows={4}
                          disabled={unknown}
                          value={checks}
                          onChange={(event) => {
                            setChecks(event.target.value);
                            setConfirmed(false);
                          }}
                        />
                        <FieldDescription>
                          One check per line, 1–12 checks of 3–160 characters.
                          Do not include full identity numbers.
                        </FieldDescription>
                      </Field>
                      <Field>
                        <p className="text-muted-foreground text-sm">
                          The decision reason is visible to the document owner.
                          Keep staff-only details in the checks, which remain
                          private to Admin.
                        </p>
                        <FieldLabel htmlFor={fieldId('review-reason')}>
                          Decision reason
                        </FieldLabel>
                        <Textarea
                          id={fieldId('review-reason')}
                          required
                          minLength={5}
                          maxLength={1000}
                          rows={3}
                          disabled={unknown}
                          value={reason}
                          onChange={(event) => {
                            setReason(event.target.value);
                            setConfirmed(false);
                          }}
                        />
                      </Field>
                      {decision === 'MANUALLY_REVIEWED' && (
                        <Field>
                          <FieldLabel htmlFor={fieldId('review-expiry')}>
                            Review expires on (India)
                          </FieldLabel>
                          <Input
                            id={fieldId('review-expiry')}
                            type="date"
                            required
                            min={pending || unknown ? undefined : indiaToday()}
                            max={record.validUntil?.slice(0, 10)}
                            disabled={unknown}
                            value={expiry}
                            onChange={(event) => {
                              setExpiry(event.target.value);
                              setConfirmed(false);
                            }}
                          />
                        </Field>
                      )}
                      <Field orientation="horizontal">
                        <input
                          id={fieldId('review-confirm')}
                          type="checkbox"
                          checked={confirmed}
                          onChange={(event) =>
                            setConfirmed(event.target.checked)
                          }
                        />
                        <FieldLabel htmlFor={fieldId('review-confirm')}>
                          I inspected this evidence and the current history.
                          These checks and this decision are accurate human
                          observations, not official verification.
                        </FieldLabel>
                      </Field>
                      <Button
                        type="submit"
                        disabled={!confirmed || busy || !preview}
                      >
                        {busy
                          ? 'Saving review…'
                          : unknown
                            ? 'Retry same decision'
                            : 'Save manual decision'}
                      </Button>
                    </FieldGroup>
                  </FieldSet>
                </form>
              )}
            </Panel>
          </>
        )}
      </div>
    </>
  );
}
