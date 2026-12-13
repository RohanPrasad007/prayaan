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
import {
  approvalBlocker,
  documentLabel,
  documentStatus,
} from '@/lib/verification-labels';
import {
  hasPendingReview,
  isDefinitiveReviewError,
  isDocumentId,
} from '@/lib/document-reviews';
import {
  decisionAttempt,
  hasPendingEntityDecision,
  isEntityKind,
  loadVerification,
  type Decision,
  type EntityKind,
  type Verification,
} from '@/lib/entity-verifications';

export default function VerificationPage() {
  const { kind, id } = useParams<{ kind: string; id: string }>();
  const staff = usePlatformStaff();
  const params = useSearchParams();
  if (!isEntityKind(kind) || !isDocumentId(id))
    return (
      <p role="alert">
        Invalid entity reference.{' '}
        <Link href="/verifications">Return to queue</Link>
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
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState('');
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
          setError('');
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setConfirmed(false);
          if (e instanceof PlatformError && [401, 403].includes(e.status))
            setData(null);
          setError(e.message || 'Verification unavailable');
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
      setError(
        'Finish the current document decision and refresh requirements before deciding.',
      );
      return;
    }
    if (!confirmed || reason.trim().length < 5 || reason.trim().length > 1000) {
      setError(
        'Confirm the independent review and enter a reason of 5–1000 characters.',
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    setReceipt('');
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
        throw new Error(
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
      setReceipt('Final decision recorded. Current status is shown below.');
    } catch (e) {
      if (!live.current) return;
      if (attempt && isDefinitiveReviewError(e)) {
        attempt.clear();
        setUncertain(false);
        setPendingFinal(false);
        setFresh(false);
        setRefresh((v) => v + 1);
      } else if (attempt) setUncertain(true);
      setError(e instanceof Error ? e.message : 'Decision failed');
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        eyebrow={kind === 'DRIVER' ? 'Driver review' : 'Vehicle review'}
        title={data?.label || 'Driver and Vehicle Verification'}
        description={`Review the documents here, then explicitly approve or reject. This is a ${BRAND_NAME} human review, not issuer verification.`}
      />
      <Link href={returnTo}>Return to verification queue</Link>
      {missingTarget && (
        <p role="alert">
          The linked document is missing, replaced or not available in this
          subject. No other document was opened automatically. Review the
          current submissions below.
        </p>
      )}
      {receipt && <p role="status">{receipt}</p>}
      {error && <p role="alert">{error}</p>}
      <Button
        variant="outline"
        disabled={busy || uncertain}
        onClick={() => {
          setConfirmed(false);
          setFresh(false);
          setRefresh((v) => v + 1);
        }}
      >
        Reload current status
      </Button>
      {!data && !error && <p role="status">Loading current evidence…</p>}
      {data && (
        <>
          <Panel>
            <p className="text-muted-foreground">
              {data.businessName} · {data.publicRef}
            </p>
            <h2 className="mt-3 text-xl font-semibold" role="status">
              {['VERIFIED', 'APPROVED'].includes(data.status) && data.canApprove
                ? `${kind === 'DRIVER' ? 'Driver' : 'Vehicle'} approved`
                : data.status === 'REJECTED'
                  ? 'Rejected · review the requirements below'
                  : data.canApprove
                    ? 'Documents complete · awaiting final Admin approval'
                    : 'Documents need attention'}
            </h2>
            {data.status === 'REJECTED' && (
              <p className="break-words whitespace-pre-wrap">
                {data.finalDecision?.reason ||
                  'Current final rejection reason unavailable. Reload to check.'}
              </p>
            )}
            <p className="mt-2">
              {
                data.documents.filter(
                  (doc) => doc.required !== false && doc.current,
                ).length
              }{' '}
              of {data.documents.filter((doc) => doc.required !== false).length}{' '}
              required documents reviewed.
            </p>
            {nextDocument?.id && (
              <Button
                type="button"
                variant="outline"
                className="mt-3 h-auto max-w-full text-left whitespace-normal"
                disabled={busy || uncertain || pendingFinal}
                onClick={() => openDocument(nextDocument.id!)}
              >
                Review next document ·{' '}
                {documentLabel(nextDocument.documentType)}
              </Button>
            )}
            {!nextDocument && !data.canApprove && (
              <p className="mt-3 h-auto max-w-full text-left whitespace-normal">
                Ask the owner to complete missing uploads or resolve the
                eligibility blockers below before final approval.
              </p>
            )}
            {data.canApprove &&
              !['APPROVED', 'VERIFIED'].includes(data.status) && (
                <a
                  href="#final-review-decision"
                  className="mt-3 inline-block font-semibold underline"
                >
                  Go to final approval
                </a>
              )}
            {!fresh && (
              <p role="status">
                Checking current requirements… Final approval is paused.
              </p>
            )}
            {pendingDocuments.length > 0 && (
              <p role="alert">
                A document decision has an unresolved result. Open that document
                and retry the exact decision before final approval.
              </p>
            )}
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer">Decision record</summary>
              <p>
                Revision {data.revision} · Status {data.status}. Decisions
                remain audited separately.
              </p>
            </details>
          </Panel>
          <fieldset
            disabled={busy || uncertain || pendingFinal}
            className="min-w-0 space-y-4"
          >
            <legend className="mb-3 text-lg font-semibold">
              Review documents
            </legend>
            {data.documents.map((doc) => (
              <section
                key={doc.id ?? doc.documentType}
                id={`document-${doc.id ?? doc.documentType}`}
                tabIndex={-1}
                className="rounded-lg border p-4"
                aria-label={documentLabel(doc.documentType)}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">
                      {documentLabel(doc.documentType)}{' '}
                      {doc.required === false ? '(optional)' : ''}
                    </h3>
                    <p>{documentStatus(doc)}</p>
                  </div>
                  {doc.id ? (
                    <Button
                      type="button"
                      variant="outline"
                      aria-label={`${activeDocument === doc.id ? 'Hide' : 'Review'} document · ${documentLabel(doc.documentType)}`}
                      aria-expanded={activeDocument === doc.id}
                      onClick={() => {
                        setConfirmed(false);
                        setOpened((previous) => new Set(previous).add(doc.id!));
                        setActiveDocument(
                          activeDocument === doc.id ? null : doc.id,
                        );
                      }}
                    >
                      {activeDocument === doc.id
                        ? 'Hide document'
                        : 'Review document'}
                    </Button>
                  ) : (
                    <p className="text-sm">
                      Ask the owner to upload this document.
                    </p>
                  )}
                </div>
                {doc.id && opened.has(doc.id) && (
                  <div hidden={activeDocument !== doc.id} className="mt-4">
                    <DocumentReview
                      id={doc.id}
                      kind={
                        kind === 'DRIVER' ? 'DRIVER_ASSET' : 'VEHICLE_DOCUMENT'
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
          <Panel>
            {data.blockers.length > 0 && (
              <ul
                aria-label="Approval blockers"
                className="mt-3 list-inside list-disc"
              >
                {data.blockers.map((blocker) => (
                  <li key={blocker}>
                    {approvalBlocker(blocker)}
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
                        Review this document
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <form id="final-review-decision" tabIndex={-1} onSubmit={submit}>
              <fieldset disabled={busy || uncertain} className="space-y-4">
                <legend className="text-lg font-semibold">
                  Final {kind === 'DRIVER' ? 'Driver' : 'vehicle'} decision
                </legend>
                <label htmlFor="entity-decision">Decision</label>
                <NativeSelect
                  id="entity-decision"
                  value={decision}
                  onChange={(e) => {
                    setDecision(e.target.value as Decision['decision']);
                    setConfirmed(false);
                  }}
                >
                  <NativeSelectOption value="APPROVE">
                    Approve
                  </NativeSelectOption>
                  <NativeSelectOption value="REJECT">Reject</NativeSelectOption>
                </NativeSelect>
                <label htmlFor="entity-reason">
                  Decision reason (shared with owner)
                </label>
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
                  I reviewed these requirements independently of the submitter
                  and understand this is not issuer verification.
                </label>
              </fieldset>
              <Button
                className="mt-4"
                type="submit"
                disabled={
                  busy ||
                  !confirmed ||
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
                  ? 'Saving decision…'
                  : uncertain || pendingFinal
                    ? 'Retry exact decision'
                    : `${decision === 'APPROVE' ? 'Approve' : 'Reject'} ${kind === 'DRIVER' ? 'Driver' : 'vehicle'}`}
              </Button>
              {(uncertain || pendingFinal) && (
                <p role="alert">
                  The result is uncertain. Retry the exact decision with its
                  saved key before making another decision.
                </p>
              )}
            </form>
          </Panel>
        </>
      )}
    </>
  );
}
