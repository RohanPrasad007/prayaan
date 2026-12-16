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
import { platformFetch, PlatformError } from '@/lib/platform';
import { DocumentEvidence } from '@/components/document-evidence';
import {
  DocumentReviewError,
  type DocumentReviewErrorCode,
} from '@/lib/review-errors';
import { indianLocales } from '@vt/i18n';
import { useVtNamespace } from '@vt/i18n/react';
import { useVerificationPresentation } from '@/i18n/use-verification-presentation';
import { isDocumentFormStatus } from '@/i18n/document-form';
import {
  documentSnapshot,
  evidenceUrl,
  hasPendingReview,
  indiaToday,
  isDefinitiveReviewError,
  isDocumentId,
  loadDocument,
  reviewAttempt,
  reviewInput,
  type DocumentDetail,
  type DocumentKind,
  type ReviewDecision,
} from '@/lib/document-reviews';

type FormError = {
  key:
    | DocumentReviewErrorCode
    | 'unavailable'
    | 'failed'
    | 'denied'
    | 'evidenceMissing';
  code?: string;
};
function documentError(
  caught: unknown,
  fallback: 'unavailable' | 'failed',
): FormError {
  if (caught instanceof DocumentReviewError)
    return { key: caught.code, code: caught.code };
  if (caught instanceof PlatformError)
    return {
      key: [401, 403].includes(caught.status)
        ? 'denied'
        : caught.code === 'DOCUMENT_EVIDENCE_MISSING'
          ? 'evidenceMissing'
          : fallback,
      code:
        caught.code && /^[A-Z][A-Z0-9_]{1,79}$/.test(caught.code)
          ? caught.code
          : `HTTP_${caught.status}`,
    };
  return {
    key: fallback,
  };
}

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
  const { t, language } = useVtNamespace('vtAdminDocumentReview');
  const verification = useVerificationPresentation();
  const vt = verification.t;
  const statusDisplay = (value: string) =>
    isDocumentFormStatus(value)
      ? t(`statuses.${value}`)
      : verification.status(value);
  const navigation = useSearchParams();
  const queueReturn = reviewReturn(
    navigation.get('returnTo'),
    '/document-reviews',
  );
  const fieldId = (name: string) => (embedded ? `${id}-${name}` : name);
  const [record, setRecord] = useState<DocumentDetail | null>(null);
  const [error, setError] = useState<FormError | null>(null);
  const [message, setMessage] = useState<ReviewDecision | null>(null);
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
      setError(null);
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
          setError(documentError(caught, 'unavailable'));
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
      ? 'historical'
      : !record.submittedByAuthUserId
        ? 'legacy'
        : record.submittedByAuthUserId === actor
          ? 'self'
          : latest?.decision === 'SUSPECTED_FORGERY' &&
              latest.reviewer_user_id === actor &&
              !pending &&
              !unknown
            ? 'forgery'
            : !record.uploadedAt ||
                record.status !==
                  (kind === 'DRIVER_ASSET' ? 'READY' : 'PENDING_REVIEW')
              ? 'unsubmitted'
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
    setError(null);
    setMessage(null);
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
          throw new DocumentReviewError(
            'DOCUMENT_CHANGED',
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
        throw new DocumentReviewError(
          'REVIEW_REPLY_UNCONFIRMED',
          'Could not confirm the review response.',
        );
      attempt.clear();
      if (!live.current) return;
      setUnknown(false);
      setPending(false);
      setChecks('');
      setReason('');
      setExpiry('');
      setConfirmed(false);
      setMessage(input.decision);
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
      setError(documentError(caught, 'failed'));
    } finally {
      if (!sent && attempt && !attempt.reused) attempt.clear();
      submitting.current = false;
      if (live.current) setBusy(false);
    }
  }
  return (
    <div lang={indianLocales[language]}>
      {!embedded && (
        <>
          <Link
            href={queueReturn}
            className="text-forest mb-5 inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
          >
            {t('back')}
          </Link>
          <PageHeading
            eyebrow={vt(
              kind === 'DRIVER_ASSET' ? 'driverKyc' : 'vehicleCompliance',
            )}
            title={
              record
                ? verification.documentLabel(record.documentType)
                : t('title')
            }
            description={t('help')}
          />
        </>
      )}
      <div className="flex flex-col gap-5">
        <div>
          <Button
            variant="outline"
            className="min-h-11"
            disabled={busy || loading}
            onClick={() => {
              setMessage(null);
              void load();
            }}
          >
            {t('refresh')}
          </Button>
        </div>
        {loading && <p role="status">{t('loading')}</p>}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>
              {t(`errors.${error.key}`)}{' '}
              {error.code && <span className="font-mono">{error.code}</span>}
            </AlertDescription>
          </Alert>
        )}
        {message && (
          <Alert role="status">
            <AlertDescription>{t(`saved.${message}`)}</AlertDescription>
          </Alert>
        )}
        {(unknown || pending) && (
          <Alert>
            <AlertDescription>{t('unresolved')}</AlertDescription>
          </Alert>
        )}
        {record && (
          <>
            {embedded && latest && (
              <div
                role="status"
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm"
              >
                <p className="font-semibold">
                  {vt(`decisions.${latest.decision}`)}
                </p>
                <p className="break-words whitespace-pre-wrap">
                  {latest.reason}
                </p>
                <p className="mt-2 text-slate-600">
                  {t('reviewed', {
                    time: verification.date(latest.created_at),
                    expiry:
                      latest.expires_on?.slice(0, 10) || t('notApplicable'),
                  })}
                </p>
              </div>
            )}
            {!embedded && (
              <>
                <Panel className="border-emerald-200">
                  <h2 className="mb-4 font-semibold">{t('currentDecision')}</h2>
                  <p className="font-semibold">
                    {latest
                      ? vt(`decisions.${latest.decision}`)
                      : t('awaiting')}
                    {latest?.decision === 'MANUALLY_REVIEWED' &&
                    ((latest.expires_on &&
                      latest.expires_on.slice(0, 10) < indiaToday()) ||
                      (record.validUntil &&
                        record.validUntil.slice(0, 10) < indiaToday())) ? (
                      <> · {t('expired')}</>
                    ) : (
                      ''
                    )}
                  </p>
                  {latest && (
                    <>
                      <p className="mt-2 break-words whitespace-pre-wrap">
                        {latest.reason}
                      </p>
                      <p className="mt-2 text-sm">
                        {t('reviewed', {
                          time: verification.date(latest.created_at),
                          expiry:
                            latest.expires_on?.slice(0, 10) ||
                            t('notApplicable'),
                        })}
                      </p>
                    </>
                  )}
                  <p className="mt-2">
                    {record.reviewState?.isLatestSubmission === false
                      ? t('historical')
                      : t('current')}
                  </p>
                  <p className="mt-2">
                    {t('entityApproval')}{' '}
                    {record.reviewState?.entityApproval.status
                      ? statusDisplay(record.reviewState.entityApproval.status)
                      : t('approvalUnavailable')}
                  </p>
                  {record.reviewState?.entityApproval.blockers.length ? (
                    <ul className="mt-2 list-inside list-disc text-sm">
                      {record.reviewState.entityApproval.blockers.map(
                        (blocker) => (
                          <li key={blocker}>{blocker}</li>
                        ),
                      )}
                    </ul>
                  ) : null}
                  <Link
                    className="text-forest mt-3 inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                    href={subjectReviewLink(
                      kind === 'DRIVER_ASSET' ? 'DRIVER' : 'VEHICLE',
                      record.subjectId,
                      queueReturn,
                      record.id,
                    )}
                  >
                    {t('openSubject')}
                  </Link>
                  <p className="text-muted-foreground mt-2 text-sm">
                    {t('separate')}
                  </p>
                </Panel>
              </>
            )}
            <details>
              <summary className="cursor-pointer font-semibold">
                {t('details')}
              </summary>
              <Panel>
                <h2 className="mb-4 font-semibold">{t('metadata')}</h2>
                <dl className="grid gap-4 text-sm sm:grid-cols-2">
                  {(
                    [
                      ['documentId', record.id],
                      ['subjectId', record.subjectId],
                      ['businessId', record.ownerBusinessId || t('notLinked')],
                      ['status', statusDisplay(record.status)],
                      [
                        'submitter',
                        record.submittedByAuthUserId || t('notRecorded'),
                      ],
                      ['uploaded', verification.date(record.uploadedAt)],
                      ['mime', record.mimeType],
                      ['size', verification.number(record.sizeBytes)],
                      [
                        'validUntil',
                        record.validUntil?.slice(0, 10) || t('notDeclared'),
                      ],
                    ] as const
                  ).map(([key, value]) => (
                    <div key={key}>
                      <dt className="text-muted-foreground">
                        {t(`fields.${key}`)}
                      </dt>
                      <dd className="break-all">{value}</dd>
                    </div>
                  ))}
                </dl>
              </Panel>
            </details>
            <Panel>
              <h2 className="mb-3 font-semibold">{t('preview')}</h2>
              <p className="text-muted-foreground mb-4 text-sm">
                {t('privateHelp')}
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
                      ? t('storageUnavailable')
                      : expired
                        ? t('accessExpired')
                        : t('unsafePreview')}
                    <Button
                      type="button"
                      variant="outline"
                      className="mt-3"
                      disabled={busy || loading}
                      onClick={() => void load()}
                    >
                      {t('renew')}
                    </Button>
                  </AlertDescription>
                </Alert>
              )}
            </Panel>
            <details>
              <summary className="cursor-pointer font-semibold">
                {t('history')}
              </summary>
              <Panel>
                <h2 className="mb-4 font-semibold">{t('history')}</h2>
                <p className="text-muted-foreground mb-4 text-sm">
                  {t('historyHelp')}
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
                            {vt(`decisions.${review.decision}`)}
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
                          {t('historyMeta', {
                            reviewer: review.reviewer_user_id,
                            time: verification.date(review.created_at),
                            expiry:
                              review.expires_on?.slice(0, 10) ||
                              t('notApplicable'),
                          })}
                        </p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p>{t('noHistory')}</p>
                )}
              </Panel>
            </details>
            <Panel>
              <h2 className="mb-5 font-semibold">{t('independent')}</h2>
              {restriction ? (
                <Alert>
                  <AlertDescription>
                    {t(`restrictions.${restriction}`)}
                  </AlertDescription>
                </Alert>
              ) : (
                <form onSubmit={submit}>
                  {(!preview || !previewLoaded) && (
                    <p
                      role="status"
                      className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-950"
                    >
                      {t('previewNeeded')}
                    </p>
                  )}
                  <FieldSet disabled={busy || !preview || !previewLoaded}>
                    <FieldLegend className="sr-only">{t('legend')}</FieldLegend>
                    <FieldGroup>
                      <Field>
                        <FieldLabel htmlFor={fieldId('review-decision')}>
                          {t('decision')}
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
                            {t('approve')}
                          </NativeSelectOption>
                          <NativeSelectOption value="REJECTED">
                            {t('reject')}
                          </NativeSelectOption>
                          <NativeSelectOption value="SUSPECTED_FORGERY">
                            {t('forgery')}
                          </NativeSelectOption>
                        </NativeSelect>
                        <FieldDescription>{t('decisionHelp')}</FieldDescription>
                      </Field>
                      <Field>
                        <FieldLabel htmlFor={fieldId('review-checks')}>
                          {t('checks')}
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
                        <FieldDescription>{t('checksHelp')}</FieldDescription>
                      </Field>
                      <Field>
                        <p className="text-muted-foreground text-sm">
                          {t('reasonHelp')}
                        </p>
                        <FieldLabel htmlFor={fieldId('review-reason')}>
                          {t('reason')}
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
                            {t('expiry')}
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
                          {t('confirm')}
                        </FieldLabel>
                      </Field>
                      <Button
                        type="submit"
                        className="min-h-11"
                        disabled={!confirmed || busy || !preview}
                      >
                        {t(busy ? 'saving' : unknown ? 'retry' : 'save')}
                      </Button>
                    </FieldGroup>
                  </FieldSet>
                </form>
              )}
            </Panel>
          </>
        )}
      </div>
    </div>
  );
}
