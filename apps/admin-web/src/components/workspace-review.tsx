'use client';
import { useState, useEffect, useCallback } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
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
import { indianLocales } from '@vt/i18n';
import { useVtNamespace } from '@vt/i18n/react';
import { useRecordPresentation } from '@/i18n/use-record-presentation';
import { isReviewField } from '@/i18n/reviews';
import { PlatformError } from '@/lib/platform';
import { workspaceReviewReturn } from '@/lib/review-navigation';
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
  business_name?: string;
  signedReadUrl?: string;
  evidence_mime?: string;
  evidence_size?: number;
  expiresInSeconds?: number;
  events?: Record<string, unknown>[];
  revisions?: Record<string, unknown>[];
}
export function WorkspaceReview({ kind }: { kind: 'eway' | 'ratings' }) {
  const returnTo = workspaceReviewReturn(
    kind,
    useSearchParams().get('returnTo'),
  );
  const { t, language } = useVtNamespace('vtAdminReviews');
  const presentation = useRecordPresentation();
  const field = (key: string) =>
    isReviewField(key) ? t(`fields.${key}`) : t('technical', { code: key });
  const formatValue = (key: string, item: unknown) =>
    key === 'valid_until'
      ? presentation.date(item)
      : typeof item === 'number'
        ? presentation.number(item)
        : presentation.value(key, item);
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
    [error, setError] = useState<{
      kind: 'storage' | 'decision';
      code?: string;
    } | null>(null),
    [message, setMessage] = useState(false),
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
        if (live) setError({ kind: 'storage' });
      });
    return () => {
      live = false;
    };
  }, [staff.userId, operationPath]);
  const recovering = uncertain || pending;
  const ewayBlocker =
    kind !== 'eway' || !data
      ? null
      : data.submitted_by === staff.userId
        ? 'ownSubmission'
        : recovering
          ? null
          : data.status !== 'PARTY_SUPPLIED'
            ? 'notAwaiting'
            : data.applicability !== 'REQUIRED'
              ? 'notRequired'
              : data.current_decision_version !== data.decision_version
                ? 'changedApplicability'
                : decision === 'MANUALLY_REVIEWED' &&
                    (!data.valid_until ||
                      !Number.isFinite(Date.parse(data.valid_until)) ||
                      new Date(data.valid_until) <= new Date())
                  ? 'billExpired'
                  : decision === 'MANUALLY_REVIEWED' && (!ready || expired)
                    ? 'previewRequired'
                    : null;
  const blocked = !!ewayBlocker;
  async function submit() {
    if (!data || !confirmed || blocked) return;
    setBusy(true);
    setError(null);
    setMessage(false);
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
      setMessage(true);
      result.reload();
    } catch (e) {
      setError({
        kind: 'decision',
        code:
          e instanceof PlatformError &&
          e.code &&
          /^[A-Z][A-Z0-9_]{1,79}$/.test(e.code)
            ? e.code
            : '',
      });
      setUncertain(!isDefinitiveReviewError(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div lang={indianLocales[language]}>
      <Link
        className="text-forest mb-4 inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
        href={returnTo}
      >
        {t('back')}
      </Link>
      <PageHeading
        eyebrow={t('independent')}
        title={t(`titles.${kind}`)}
        description={t(`descriptions.${kind}`)}
      />
      {result.loading && <p role="status">{t('loading')}</p>}
      {result.error && (
        <p role="alert">
          {t('unavailable')}{' '}
          <span className="font-mono">{result.errorCode}</span>
        </p>
      )}
      <Button
        variant="outline"
        className="min-h-11"
        disabled={busy || uncertain}
        onClick={result.reload}
      >
        {t('reload')}
      </Button>
      {data && (
        <div
          className={`mt-5 grid items-start gap-5 ${kind === 'eway' ? 'xl:grid-cols-[minmax(0,1.5fr)_minmax(20rem,1fr)]' : 'lg:grid-cols-2'}`}
        >
          <Panel className="min-w-0">
            <h2 className="text-xl font-bold break-words">
              {kind === 'ratings'
                ? data.subject_name || data.consignment_ref
                : data.consignment_ref}
            </h2>
            <Link
              className="text-forest inline-flex min-h-11 items-center underline"
              href={`/records/consignment/${data.consignment_id}`}
            >
              {t('shipment')}
            </Link>
            {kind === 'ratings' && (
              <>
                <p className="mt-2 text-sm text-slate-600">
                  {data.consignment_ref}
                </p>
                <dl className="mt-4 grid grid-cols-2 gap-4 rounded-xl bg-emerald-50 p-4 text-sm">
                  <div>
                    <dt className="text-slate-600">{field('status')}</dt>
                    <dd className="mt-1 font-semibold break-words">
                      {presentation.status(data.status)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-600">{field('overall')}</dt>
                    <dd className="mt-1 font-semibold">
                      {data.overall == null
                        ? t('notRecorded')
                        : presentation.number(data.overall)}
                    </dd>
                  </div>
                </dl>
                <h3 className="mt-5 font-semibold">{t('reviewText')}</h3>
                <blockquote className="mt-3 rounded-xl border-l-4 border-emerald-600 bg-slate-50 p-4 text-base leading-relaxed break-words whitespace-pre-wrap">
                  {data.comment || t('noComment')}
                </blockquote>
              </>
            )}
            <dl
              className={
                kind === 'eway'
                  ? 'mt-4 grid gap-4 text-sm sm:grid-cols-2'
                  : 'mt-4 space-y-2'
              }
            >
              {(kind === 'eway'
                ? [
                    'status',
                    'bill_number',
                    'invoice_reference',
                    'vehicle_number',
                    'valid_until',
                  ]
                : ['subject_name', 'reviewer_name', 'version']
              ).map((key) => {
                const value = data[key as keyof Detail];
                return value !== undefined ? (
                  <div key={key}>
                    <dt className="text-muted-foreground text-sm">
                      {field(key)}
                    </dt>
                    <dd className="break-words whitespace-pre-wrap">
                      {formatValue(key, value)}
                    </dd>
                  </div>
                ) : null;
              })}
              {kind === 'eway' && (
                <>
                  <div>
                    <dt className="text-slate-600">{t('business')}</dt>
                    <dd className="break-words">
                      {data.business_name || t('notRecorded')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-600">{t('applicability')}</dt>
                    <dd>
                      {data.applicability === 'REQUIRED'
                        ? t('required')
                        : data.applicability === 'NOT_APPLICABLE'
                          ? t('notApplicable')
                          : data.applicability || t('notRecorded')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-600">{t('decisionVersions')}</dt>
                    <dd>
                      {t('versions', {
                        bill:
                          data.decision_version == null
                            ? t('notRecorded')
                            : presentation.number(data.decision_version),
                        current:
                          data.current_decision_version == null
                            ? t('notRecorded')
                            : presentation.number(
                                data.current_decision_version,
                              ),
                      })}
                    </dd>
                  </div>
                </>
              )}
            </dl>
            {kind === 'eway' && (
              <h3 className="mt-6 mb-3 font-semibold">
                {t('evidenceHeading')}
              </h3>
            )}
            {kind === 'eway' && data.signedReadUrl && !expired && (
              <DocumentEvidence
                url={data.signedReadUrl}
                mimeType={data.evidence_mime!}
                sizeLimit={Number(data.evidence_size)}
                onReady={previewReady}
                onFailure={previewFailed}
              />
            )}{' '}
            {expired && <p role="alert">{t('expired')}</p>}
            {kind === 'eway' && !data.signedReadUrl && (
              <p
                role="status"
                className="mt-4 rounded-xl bg-amber-50 p-4 text-sm"
              >
                {t('previewRequired')}
              </p>
            )}
            <details
              className="mt-5"
              open={kind === 'ratings' ? true : undefined}
            >
              <summary className="min-h-11 cursor-pointer py-3 font-semibold">
                {t('history')}
              </summary>
              {!(data.events ?? data.revisions ?? []).length && (
                <p className="text-sm">{t('noHistory')}</p>
              )}
              {(data.events ?? data.revisions ?? []).map((event, index) =>
                kind === 'eway' ? (
                  <article
                    key={index}
                    className="mt-3 rounded-xl border border-slate-200 p-4 text-sm"
                  >
                    <p className="font-semibold">
                      {presentation.status(event.kind ?? event.decision)}
                    </p>
                    <p className="mt-1 text-slate-600">
                      {presentation.date(event.created_at)}
                    </p>
                    {(() => {
                      const details =
                        event.details && typeof event.details === 'object'
                          ? (event.details as Record<string, unknown>)
                          : event;
                      const note = details.note ?? details.reason;
                      return typeof note === 'string' ? (
                        <p className="mt-2 break-words whitespace-pre-wrap">
                          {note}
                        </p>
                      ) : null;
                    })()}
                    <details className="mt-2">
                      <summary className="cursor-pointer py-2 text-slate-600">
                        {t('eventDetails')}
                      </summary>
                      <pre className="mt-2 text-xs break-words whitespace-pre-wrap">
                        {JSON.stringify(event, null, 2)}
                      </pre>
                    </details>
                  </article>
                ) : (
                  <article
                    key={index}
                    className="mt-3 rounded-xl border-l-4 border-slate-300 bg-slate-50 p-4 text-sm"
                  >
                    <p className="font-semibold">
                      {t('ratingRevision', {
                        version:
                          event.version == null
                            ? t('notRecorded')
                            : presentation.number(event.version),
                      })}{' '}
                      · {presentation.status(event.status)}
                    </p>
                    <p className="mt-1 text-slate-600">
                      {presentation.date(event.created_at)}
                    </p>
                    <p className="mt-2 break-words whitespace-pre-wrap">
                      {typeof event.change_reason === 'string'
                        ? event.change_reason
                        : t('notRecorded')}
                    </p>
                  </article>
                ),
              )}
            </details>
          </Panel>
          <Panel
            className={
              kind === 'eway'
                ? 'min-w-0 border-emerald-200 xl:sticky xl:top-4'
                : ''
            }
          >
            <h2 className="font-bold">{t('recordDecision')}</h2>
            {kind === 'eway' && (
              <p className="mt-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-950">
                {t('manualBoundary')}
              </p>
            )}
            {kind === 'ratings' && (
              <>
                <p className="mt-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-950">
                  {t(decision === 'HIDDEN' ? 'hideOutcome' : 'restoreOutcome')}
                </p>
                <p className="mt-3 text-sm break-words">
                  {t('ratingContext', {
                    subject: data.subject_name || t('notRecorded'),
                    reference: data.consignment_ref,
                    version:
                      data.version == null
                        ? t('notRecorded')
                        : presentation.number(data.version),
                  })}
                </p>
              </>
            )}
            <fieldset disabled={busy || uncertain} className="mt-4 space-y-4">
              <label className="block">
                {t('decision')}
                <NativeSelect
                  aria-label={t('decision')}
                  className="min-h-11"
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
                      {kind === 'ratings'
                        ? t(x === 'HIDDEN' ? 'hideRating' : 'restoreRating')
                        : presentation.status(x)}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className="block">
                {t('reason')}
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
                {t('confirmation')}
              </label>
            </fieldset>
            {blocked && (
              <p className="mt-3" role="alert">
                {ewayBlocker ? t(ewayBlocker) : t('blocked')}
              </p>
            )}
            {recovering && (
              <p className="mt-3" role="alert">
                {t('recovering')}
              </p>
            )}
            {error && (
              <p className="mt-3 text-red-700" role="alert">
                {t(error.kind === 'storage' ? 'storageError' : 'decisionError')}{' '}
                {error.code && <span className="font-mono">{error.code}</span>}
              </p>
            )}
            {message && (
              <p className="mt-3" role="status">
                {t('saved')}
              </p>
            )}
            <Button
              className="bg-forest mt-4 min-h-12 text-white"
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
              {t(busy ? 'saving' : recovering ? 'retry' : 'confirm')}
            </Button>
          </Panel>
        </div>
      )}
    </div>
  );
}
