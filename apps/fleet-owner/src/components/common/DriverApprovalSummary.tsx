'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { httpClient } from '@/api/client/httpClient';
import {
  fleetSessionGeneration,
  assertFleetSession,
} from '@/api/client/sessionBoundary';
import { documentReviewStateSchema } from '@/models/documentReview';
import {
  reviewFeedbackSchema,
  type ReviewFeedback,
} from '@/models/reviewFeedback';
import { useDocumentReviewRefresh } from '@/hooks/useDocumentReviewRefresh';
import { Button } from '@/components';
import { DocumentDecision } from './DocumentDecision';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

const schema = z.object({
  driverId: z.string(),
  kycStatus: z.string(),
  documents: z.array(
    z.object({
      assetId: z.string(),
      documentType: z.string(),
      status: z.string(),
      reviewState: documentReviewStateSchema.nullable(),
    }),
  ),
});
type Review = z.infer<typeof schema>;
export function DriverApprovalSummary({ id }: { id: string }) {
  const vt = useWorkflowMessages();

  const [record, setRecord] = useState<Review | null>(null),
    [feedback, setFeedback] = useState<ReviewFeedback | null>(null);
  const live = useRef(false),
    sequence = useRef(0);
  const load = useCallback(async () => {
    const generation = fleetSessionGeneration(),
      request = ++sequence.current;
    try {
      const [docs, final] = await Promise.all([
        httpClient.get<unknown>(
          `/api/v1/drivers/${encodeURIComponent(id)}/kyc-documents`,
          { params: { metadataOnly: true } },
        ),
        httpClient.get<unknown>(
          `/api/v1/verification-feedback/DRIVER/${encodeURIComponent(id)}`,
        ),
      ]);
      assertFleetSession(generation);
      const parsed = schema.parse(docs),
        decision = reviewFeedbackSchema.parse(final);
      if (parsed.driverId !== id) throw Error('Driver changed');
      if (live.current && request === sequence.current) {
        setRecord(parsed);
        setFeedback(decision);
      }
    } catch (error) {
      if (live.current && request === sequence.current) {
        setRecord(null);
        setFeedback(null);
      }
      throw error;
    }
  }, [id]);
  const retire = useCallback(() => {
    live.current = false;
    sequence.current++;
  }, []);
  useEffect(() => {
    live.current = true;
    void Promise.resolve()
      .then(() => {
        if (live.current) return load();
      })
      .catch(() => undefined);
    return retire;
  }, [load, retire]);
  const latest =
    record?.documents.filter((doc) => doc.reviewState?.isLatestSubmission) ??
    [];
  const complete = ['AADHAAR_FRONT', 'DRIVING_LICENSE'].every((type) =>
    latest.some(
      (doc) =>
        doc.documentType === type &&
        doc.status === 'READY' &&
        doc.reviewState?.manualReview?.decision === 'MANUALLY_REVIEWED' &&
        !doc.reviewState.manualReview.expired &&
        doc.reviewState.entityApproval.documentsCurrent,
    ),
  );
  const approved =
    record?.kycStatus === 'APPROVED' &&
    feedback?.status === 'APPROVED' &&
    complete &&
    latest
      .filter((doc) => doc.documentType !== 'AADHAAR_BACK')
      .every((doc) => doc.reviewState?.entityApproval.ready);
  const refresh = useDocumentReviewRefresh(load, !approved);
  return (
    <section
      aria-label={vt('m61544f2eea8f')}
      className="my-4 space-y-3 rounded border border-line p-4"
    >
      <div role="status">
        <h2 className="font-bold">
          {!record
            ? vt('m5a851ea545ac')
            : approved
              ? vt('mc069402e0a78')
              : record.kycStatus === 'REJECTED'
                ? vt('m3c6e4ce8613e')
                : complete
                  ? vt('m1db456d60c68')
                  : vt('m338f3e5bca83')}
        </h2>
      </div>
      <p className="text-sm">
        {complete && !approved ? vt('mc63bbd6417d3') : vt('mcb64dbbb2c82')}
      </p>
      {record?.kycStatus === 'REJECTED' && (
        <p className="break-words whitespace-pre-wrap">
          {feedback?.decision === 'REJECT'
            ? feedback.reason
            : vt('mf7246b966749')}
        </p>
      )}
      <Button
        onClick={() => void refresh.refresh(true)}
        disabled={refresh.refreshing}
      >
        {vt('mfd83899c724b')}
      </Button>
      <p className="text-xs">{vt('mb2b3d6639d07')}</p>
      {refresh.error && <p role="alert">{refresh.error}</p>}
      <details>
        <summary className="cursor-pointer font-semibold">
          {vt('m06009a179391')}
        </summary>
        <div className="mt-3 space-y-3">
          {latest.length ? (
            latest.map((doc) => (
              <div key={doc.assetId}>
                <p className="font-semibold">
                  {doc.documentType === 'AADHAAR_FRONT'
                    ? vt('ma7dfa6e4171d')
                    : doc.documentType === 'AADHAAR_BACK'
                      ? vt('m1cb4d88108e6')
                      : vt('m8f25a3bff2d2')}
                </p>
                <DocumentDecision state={doc.reviewState} />
              </div>
            ))
          ) : (
            <p>{vt('mbf59eb6c81f1')}</p>
          )}
        </div>
      </details>
    </section>
  );
}
