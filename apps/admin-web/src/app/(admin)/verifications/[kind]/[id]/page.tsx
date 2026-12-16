'use client';
import { BRAND_NAME } from '@/config/brand';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { reviewReturn } from '@/lib/review-navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@vt/ui/components/button';
import { Textarea } from '@vt/ui/components/textarea';
import {
  NativeSelect,
  NativeSelectOption,
} from '@vt/ui/components/native-select';
import {
  PageHeading,
  Panel,
  usePlatformStaff,
} from '@/components/platform-shell';
import { platformFetch, PlatformError } from '@/lib/platform';
import { DocumentReview } from '@/components/document-review-form';
import { indianLocales } from '@vt/i18n';
import { useVtNamespace } from '@vt/i18n/react';
import { useVerificationPresentation } from '@/i18n/use-verification-presentation';
import {
  isSubjectBlocker,
  subjectBlockerMessages,
} from '@/i18n/subject-review';
import { DocumentReviewError } from '@/lib/review-errors';
import {
  hasPendingReview,
  isDefinitiveReviewError,
  isDocumentId,
} from '@/lib/document-reviews';
import {
  EntityVerificationError,
  type EntityVerificationErrorCode,
  decisionAttempt,
  hasPendingEntityDecision,
  isEntityKind,
  loadVerification,
  type Decision,
  type EntityKind,
  type Verification,
} from '@/lib/entity-verifications';

type SubjectError = {
  key:
    | EntityVerificationErrorCode
    | 'unavailable'
    | 'failed'
    | 'finish'
    | 'confirm'
    | 'denied';
  code?: string;
};
function entityError(
  caught: unknown,
  fallback: 'unavailable' | 'failed',
): SubjectError {
  if (caught instanceof EntityVerificationError)
    return { key: caught.code, code: caught.code };
  if (caught instanceof DocumentReviewError)
    return { key: fallback, code: caught.code };
  if (caught instanceof PlatformError)
    return {
      key: [401, 403].includes(caught.status) ? 'denied' : fallback,
      code:
        caught.code && /^[A-Z][A-Z0-9_]{1,79}$/.test(caught.code)
          ? caught.code
          : `HTTP_${caught.status}`,
    };
  return { key: fallback };
}
export default function VerificationPage() {
  const { t, language } = useVtNamespace('vtAdminSubject');
  const { kind, id } = useParams<{ kind: string; id: string }>();
  const staff = usePlatformStaff();
  const params = useSearchParams();
  if (!isEntityKind(kind) || !isDocumentId(id))
    return (
      <p lang={indianLocales[language]} role="alert">
        {t('invalid')} <Link href="/verifications">{t('queue')}</Link>
      </p>
    );
  return (
    <VerificationForm
      key={`${staff.userId}:${kind}:${id}`}
      kind={kind}
      id={id}
      actor={staff.userId}
      targetDocument={params.get('document')}
      returnTo={reviewReturn(params.get('returnTo'))}
    />
  );
}
function VerificationForm({
  kind,
  id,
  actor,
  targetDocument,
  returnTo,
}: {
  kind: EntityKind;
  id: string;
  actor: string;
  targetDocument: string | null;
  returnTo: string;
}) {
  const { t, language } = useVtNamespace('vtAdminSubject');
  const verification = useVerificationPresentation();
  const { documentLabel, documentStatus, number } = verification;
  const blockerLabel = (value: string) => {
    if (value === 'Active enrolled subject and business required')
      return t('blocker.active');
    const separator = value.indexOf(':');
    const reason = separator < 0 ? '' : value.slice(separator + 1).trim();
    return separator >= 0 && isSubjectBlocker(reason)
      ? t(`blocker.${subjectBlockerMessages[reason]}`, {
          document: documentLabel(value.slice(0, separator)),
        })
      : value;
  };
  const handledTarget = useRef<string | null>(null);
  const [pendingFinal, setPendingFinal] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [activeDocument, setActiveDocument] = useState<string | null>(null);
  const [opened, setOpened] = useState<Set<string>>(() => new Set());
  const [activities, setActivities] = useState<Record<string, boolean>>({});
  const [pendingDocuments, setPendingDocuments] = useState<string[]>([]);
  const onActivity = useCallback((documentId: string, active: boolean) => {
    setActivities((previous) =>
      previous[documentId] === active
        ? previous
        : { ...previous, [documentId]: active },
    );
  }, []);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const [data, setData] = useState<Verification | null>(null);
  const [error, setError] = useState<SubjectError | null>(null);
  const [receipt, setReceipt] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [decision, setDecision] = useState<Decision['decision']>('APPROVE');
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const lock = useRef(false);
  const onDocumentSaved = useCallback(() => {
    setFresh(false);
    setConfirmed(false);
    setRefresh((v) => v + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadVerification(kind, id, controller.signal)
      .then(async (value) => {
        const pendingDecision = await hasPendingEntityDecision(actor, kind, id);
        const unresolved = await Promise.all(
          value.documents.map(async (doc) =>
            doc.id &&
            (await hasPendingReview(
              actor,
              kind === 'DRIVER' ? 'DRIVER_ASSET' : 'VEHICLE_DOCUMENT',
              doc.id,
            ))
              ? doc.id
              : null,
          ),
        );
        if (!controller.signal.aborted) {
          setData(value);
          if (targetDocument && handledTarget.current !== targetDocument) {
            handledTarget.current = targetDocument;
            if (
              isDocumentId(targetDocument) &&
              value.documents.some((doc) => doc.id === targetDocument)
            ) {
              setOpened((previous) => new Set(previous).add(targetDocument));
              setActiveDocument(targetDocument);
            }
          }
          setConfirmed(false);
          setPendingFinal(pendingDecision);
          setFresh(true);
          setPendingDocuments(
            unresolved.filter((item): item is string => Boolean(item)),
          );
          setError(null);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setConfirmed(false);
          if (e instanceof PlatformError && [401, 403].includes(e.status))
            setData(null);
          setError(entityError(e, 'unavailable'));
        }
      });
    return () => controller.abort();
  }, [kind, id, actor, refresh, targetDocument]);
  useEffect(() => {
    if (activeDocument)
      document.getElementById(`document-${activeDocument}`)?.focus();
  }, [activeDocument]);
  const missingTarget = Boolean(
    data &&
    targetDocument &&
    (!isDocumentId(targetDocument) ||
      !data.documents.some((doc) => doc.id === targetDocument)),
  );
  const nextDocument = data?.documents.find((doc) => doc.id && !doc.current);
  function openDocument(documentId: string) {
    setConfirmed(false);
    setOpened((previous) => new Set(previous).add(documentId));
    setActiveDocument(documentId);
    document.getElementById(`document-${documentId}`)?.focus();
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!data || lock.current) return;
    if (
      !(uncertain || pendingFinal) &&
      (!fresh ||
        pendingDocuments.length > 0 ||
        data.documents.some((doc) => doc.id && activities[doc.id]))
    ) {
      setError({ key: 'finish' });
      return;
    }
    if (!confirmed || reason.trim().length < 5 || reason.trim().length > 1000) {
      setError({ key: 'confirm' });
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    setReceipt(false);
    let attempt: Awaited<ReturnType<typeof decisionAttempt>> | undefined;
    try {
      attempt = await decisionAttempt(actor, kind, id, {
        decision,
        reason: reason.trim(),
        expectedRevision: data.revision,
      });
      if (!live.current) return;
      const result = await platformFetch<{
        data: {
          id: string;
          kind: EntityKind;
          status: string;
          revision: number;
          auditId: string;
          officialVerification: false;
        };
      }>(`/verifications/${kind}/${id}`, {
        method: 'POST',
        headers: { 'Idempotency-Key': attempt.key },
        body: JSON.stringify(attempt.body),
      });
      if (
        !result.data ||
        result.data.id !== id ||
        result.data.kind !== kind ||
        !isDocumentId(result.data.auditId) ||
        result.data.officialVerification !== false ||
        result.data.status !==
          (decision === 'REJECT'
            ? 'REJECTED'
            : kind === 'DRIVER'
              ? 'APPROVED'
              : 'VERIFIED') ||
        result.data.revision !== attempt.body.expectedRevision + 1
      )
        throw new EntityVerificationError(
          'ENTITY_REPLY_UNCONFIRMED',
          'Decision response could not be confirmed. Retry the same decision.',
        );
      attempt.clear();
      if (!live.current) return;
      setUncertain(false);
      setPendingFinal(false);
      setReason('');
      setConfirmed(false);
      setFresh(false);
      setRefresh((v) => v + 1);
      setReceipt(true);
    } catch (e) {
      if (!live.current) return;
      if (attempt && isDefinitiveReviewError(e)) {
        attempt.clear();
        setUncertain(false);
        setPendingFinal(false);
        setFresh(false);
        setRefresh((v) => v + 1);
      } else if (attempt) setUncertain(true);
      setError(entityError(e, 'failed'));
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }
  const finalGuidance = busy
    ? t('saving')
    : uncertain || pendingFinal
      ? null
      : !fresh
        ? t('checking')
        : pendingDocuments.length > 0
          ? t('finishDocument')
          : data?.documents.some((doc) => doc.id && activities[doc.id])
            ? t('finishDocument')
            : decision === 'APPROVE' &&
                data &&
                ['APPROVED', 'VERIFIED'].includes(data.status)
              ? t('alreadyApproved')
              : decision === 'APPROVE' && !data?.canApprove
                ? t('approvalBlocked')
                : reason.trim().length < 5 || reason.trim().length > 1000
                  ? t('reasonNeeded')
                  : !confirmed
                    ? t('confirmationNeeded')
                    : null;
  return (
    <div lang={indianLocales[language]}>
      <PageHeading
        eyebrow={t(`eyebrow.${kind}`)}
        title={data?.label || t('title')}
        description={t('help', { brand: BRAND_NAME })}
      />
      <Link
        className="text-forest mr-3 mb-4 inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
        href={returnTo}
      >
        {t('returnQueue')}
      </Link>
      {missingTarget && <p role="alert">{t('missing')}</p>}
      {receipt && <p role="status">{t('receipt')}</p>}
      {error && (
        <p role="alert" className="my-4 rounded-xl bg-red-50 p-4 text-red-800">
          {t(`errors.${error.key}`)}{' '}
          {error.code && <span className="font-mono">{error.code}</span>}
        </p>
      )}
      <Button
        variant="outline"
        className="mb-5 min-h-11"
        disabled={busy || uncertain}
        onClick={() => {
          setConfirmed(false);
          setFresh(false);
          setRefresh((v) => v + 1);
        }}
      >
        {t('reload')}
      </Button>
      {!data && !error && <p role="status">{t('loading')}</p>}
      {data && (
        <>
          <Panel className="mb-6">
            <p className="text-muted-foreground">
              {data.businessName} · {data.publicRef}
            </p>
            <p className="mt-2 text-sm text-slate-600">
              {t('recordedStatus', {
                status: verification.status(data.status),
              })}
            </p>
            <h2 className="mt-3 text-xl font-semibold" role="status">
              {['VERIFIED', 'APPROVED'].includes(data.status) && data.canApprove
                ? t(`approved.${kind}`)
                : data.status === 'REJECTED'
                  ? t('rejected')
                  : data.canApprove
                    ? t('ready')
                    : t('attention')}
            </h2>
            {data.status === 'REJECTED' && (
              <p className="break-words whitespace-pre-wrap">
                {data.finalDecision?.reason || t('reasonUnavailable')}
              </p>
            )}
            <p className="mt-2">
              {verification.t('progress', {
                reviewed: number(
                  data.documents.filter(
                    (doc) => doc.required !== false && doc.current,
                  ).length,
                ),
                required: number(
                  data.documents.filter((doc) => doc.required !== false).length,
                ),
              })}
            </p>
            {nextDocument?.id && (
              <Button
                type="button"
                variant="outline"
                className="mt-3 h-auto max-w-full text-left whitespace-normal"
                disabled={busy || uncertain || pendingFinal}
                onClick={() => openDocument(nextDocument.id!)}
              >
                {t('nextDocument', {
                  document: documentLabel(nextDocument.documentType),
                })}
              </Button>
            )}
            {!nextDocument && !data.canApprove && (
              <p className="mt-3 h-auto max-w-full text-left whitespace-normal">
                {t('missingUploads')}
              </p>
            )}
            {data.canApprove &&
              !['APPROVED', 'VERIFIED'].includes(data.status) && (
                <a
                  href="#final-review-decision"
                  className="mt-3 inline-block font-semibold underline"
                >
                  {t('finalApproval')}
                </a>
              )}
            {!fresh && <p role="status">{t('checking')}</p>}
            {pendingDocuments.length > 0 && (
              <p role="alert">{t('pendingDocument')}</p>
            )}
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer">
                {t('decisionRecord')}
              </summary>
              <p>
                {t('revision', {
                  revision: number(data.revision),
                  status: data.status,
                })}
              </p>
            </details>
          </Panel>
          <div className="grid items-start gap-5 xl:grid-cols-[15rem_minmax(0,1fr)]">
            <nav
              aria-label={t('documentChecklist')}
              className="rounded-2xl border border-slate-200 bg-white p-4 xl:sticky xl:top-4"
            >
              <h2 className="mb-3 font-semibold">{t('documentChecklist')}</h2>
              <ul className="space-y-2">
                {data.documents.map((doc) => (
                  <li key={doc.id ?? doc.documentType}>
                    {doc.id ? (
                      <Button
                        type="button"
                        variant="ghost"
                        className={`h-auto min-h-12 w-full items-start justify-start border px-3 py-3 text-left whitespace-normal ${activeDocument === doc.id ? 'border-emerald-200 bg-emerald-50' : 'border-transparent'}`}
                        disabled={busy || uncertain || pendingFinal}
                        aria-current={
                          activeDocument === doc.id ? 'step' : undefined
                        }
                        onClick={() => openDocument(doc.id!)}
                      >
                        <span>
                          <span className="block font-semibold">
                            {documentLabel(doc.documentType)}
                          </span>
                          <span className="mt-1 block text-xs font-normal text-slate-600">
                            {documentStatus(doc)}
                          </span>
                        </span>
                      </Button>
                    ) : (
                      <div className="rounded-lg bg-slate-50 p-3 text-sm">
                        <p className="font-semibold">
                          {documentLabel(doc.documentType)}
                        </p>
                        <p className="mt-1 text-slate-600">{t('askUpload')}</p>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              <a
                href="#final-review-decision"
                className="text-forest mt-4 inline-flex min-h-11 items-center text-sm font-semibold underline"
              >
                {t('finalApproval')}
              </a>
            </nav>
            <fieldset
              disabled={busy || uncertain || pendingFinal}
              className="min-w-0 space-y-4"
            >
              <legend className="mb-3 text-lg font-semibold">
                {t('reviewDocuments')}
              </legend>
              {data.documents.map((doc) => (
                <section
                  key={doc.id ?? doc.documentType}
                  id={`document-${doc.id ?? doc.documentType}`}
                  tabIndex={-1}
                  className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
                  aria-label={documentLabel(doc.documentType)}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">
                        {documentLabel(doc.documentType)}{' '}
                        {doc.required === false ? t('optional') : ''}
                      </h3>
                      <p>{documentStatus(doc)}</p>
                      <p className="mt-1 text-sm text-slate-600">
                        {t('documentExpiry', {
                          date: doc.reviewExpiresOn
                            ? verification.date(doc.reviewExpiresOn)
                            : t('expiryUnavailable'),
                        })}
                      </p>
                    </div>
                    {doc.id ? (
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-11"
                        aria-label={t(
                          activeDocument === doc.id
                            ? 'hideLabel'
                            : 'reviewLabel',
                          { document: documentLabel(doc.documentType) },
                        )}
                        aria-expanded={activeDocument === doc.id}
                        onClick={() => {
                          setConfirmed(false);
                          setOpened((previous) =>
                            new Set(previous).add(doc.id!),
                          );
                          setActiveDocument(
                            activeDocument === doc.id ? null : doc.id,
                          );
                        }}
                      >
                        {t(activeDocument === doc.id ? 'hide' : 'review')}
                      </Button>
                    ) : (
                      <p className="text-sm">{t('askUpload')}</p>
                    )}
                  </div>
                  {doc.id && opened.has(doc.id) && (
                    <div hidden={activeDocument !== doc.id} className="mt-4">
                      <DocumentReview
                        id={doc.id}
                        kind={
                          kind === 'DRIVER'
                            ? 'DRIVER_ASSET'
                            : 'VEHICLE_DOCUMENT'
                        }
                        actor={actor}
                        embedded
                        onSaved={onDocumentSaved}
                        onActivity={onActivity}
                      />
                    </div>
                  )}
                </section>
              ))}
            </fieldset>
          </div>
          <Panel className="mt-6 border-emerald-200">
            <p className="text-forest mb-3 text-sm font-semibold">
              {t('finalStep')}
            </p>
            {data.blockers.length > 0 && (
              <ul
                aria-label={t('blockers')}
                className="mb-5 list-inside list-disc space-y-2 rounded-xl bg-amber-50 p-4 text-sm text-amber-950"
              >
                {data.blockers.map((blocker) => (
                  <li key={blocker}>
                    {blockerLabel(blocker)}
                    {data.documents.find((doc) =>
                      blocker.startsWith(doc.documentType + ':'),
                    )?.id && (
                      <a
                        className="ml-2 underline"
                        href={`#document-${data.documents.find((doc) => blocker.startsWith(doc.documentType + ':'))!.id}`}
                        onClick={() => {
                          const docId = data.documents.find((doc) =>
                            blocker.startsWith(doc.documentType + ':'),
                          )!.id!;
                          setOpened((previous) => new Set(previous).add(docId));
                          setActiveDocument(docId);
                          document.getElementById(`document-${docId}`)?.focus();
                        }}
                      >
                        {t('reviewThis')}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <form
              id="final-review-decision"
              tabIndex={-1}
              onSubmit={submit}
              aria-describedby={
                finalGuidance ? 'final-decision-guidance' : undefined
              }
            >
              <fieldset disabled={busy || uncertain} className="space-y-4">
                <legend className="text-lg font-semibold">
                  {t(`final.${kind}`)}
                </legend>
                <label htmlFor="entity-decision">{t('decision')}</label>
                <NativeSelect
                  id="entity-decision"
                  className="min-h-11"
                  value={decision}
                  onChange={(e) => {
                    setDecision(e.target.value as Decision['decision']);
                    setConfirmed(false);
                  }}
                >
                  <NativeSelectOption value="APPROVE">
                    {t('approve')}
                  </NativeSelectOption>
                  <NativeSelectOption value="REJECT">
                    {t('reject')}
                  </NativeSelectOption>
                </NativeSelect>
                <label htmlFor="entity-reason">{t('reason')}</label>
                <Textarea
                  id="entity-reason"
                  required
                  minLength={5}
                  maxLength={1000}
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setConfirmed(false);
                  }}
                />
                <label className="flex gap-2">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                  />
                  {t('confirm')}
                </label>
              </fieldset>
              <Button
                className="bg-forest mt-4 min-h-12 text-white"
                type="submit"
                disabled={
                  busy ||
                  !confirmed ||
                  reason.trim().length < 5 ||
                  reason.trim().length > 1000 ||
                  (!(uncertain || pendingFinal) &&
                    (!fresh ||
                      pendingDocuments.length > 0 ||
                      data.documents.some(
                        (doc) => doc.id && activities[doc.id],
                      ) ||
                      (decision === 'APPROVE' &&
                        (!data.canApprove ||
                          ['APPROVED', 'VERIFIED'].includes(data.status)))))
                }
              >
                {busy
                  ? t('saving')
                  : uncertain || pendingFinal
                    ? t('retry')
                    : t(`actions.${decision}.${kind}`)}
              </Button>
              {finalGuidance && (
                <p
                  id="final-decision-guidance"
                  role="status"
                  className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-700"
                >
                  {finalGuidance}
                </p>
              )}
              {(uncertain || pendingFinal) && (
                <p role="alert">{t('uncertain')}</p>
              )}
            </form>
          </Panel>
        </>
      )}
    </div>
  );
}
