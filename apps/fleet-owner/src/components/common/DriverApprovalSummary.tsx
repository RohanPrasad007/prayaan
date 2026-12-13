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
      aria-label="Driver approval status"
      className="my-4 space-y-3 rounded border border-line p-4"
    >
      <h2 className="font-bold" role="status">
        {!record
          ? 'Current Driver review unavailable'
          : approved
            ? 'Driver approved'
            : record.kycStatus === 'REJECTED'
              ? 'Driver rejected · action required'
              : complete
                ? 'Documents complete · Awaiting Admin approval'
                : 'Awaiting Admin document review'}
      </h2>
      <p className="text-sm">
        {complete && !approved
          ? 'Documents are reviewed. An Admin must explicitly approve this Driver.'
          : 'The Driver submits or replaces requested documents; Admin reviews and final approval stay separate.'}
      </p>
      {record?.kycStatus === 'REJECTED' && (
        <p className="break-words whitespace-pre-wrap">
          {feedback?.decision === 'REJECT'
            ? feedback.reason
            : 'Rejection reason unavailable. Refresh to check.'}
        </p>
      )}
      <Button
        onClick={() => void refresh.refresh(true)}
        disabled={refresh.refreshing}
      >
        Refresh Driver review status
      </Button>
      <p className="text-xs">
        Automatic checks are limited. Refresh to check again.
      </p>
      {refresh.error && <p role="alert">{refresh.error}</p>}
      <details>
        <summary className="cursor-pointer font-semibold">
          Document review details
        </summary>
        <div className="mt-3 space-y-3">
          {latest.length ? (
            latest.map((doc) => (
              <div key={doc.assetId}>
                <p className="font-semibold">
                  {doc.documentType === 'AADHAAR_FRONT'
                    ? 'Aadhaar front'
                    : doc.documentType === 'AADHAAR_BACK'
                      ? 'Aadhaar back (optional)'
                      : 'Driving licence'}
                </p>
                <DocumentDecision state={doc.reviewState} />
              </div>
            ))
          ) : (
            <p>
              No current submitted evidence to display. Ask the Driver to finish
              the upload.
            </p>
          )}
        </div>
      </details>
    </section>
  );
}
