import type { FleetDocument } from '@/models';
import { latestDocuments } from '@/models/documentReview';
import type { ReviewFeedback } from '@/models/reviewFeedback';

const required = [
  'REGISTRATION_CERTIFICATE',
  'FITNESS_CERTIFICATE',
  'INSURANCE_POLICY',
  'POLLUTION_UNDER_CONTROL',
];
export function VehicleApprovalSummary({
  status,
  documents,
  feedback,
}: {
  status: string;
  documents: FleetDocument[];
  feedback: ReviewFeedback | null;
}) {
  const current = latestDocuments(documents);
  const submitted = required.map((type) =>
    current.find((doc) => doc.kind === type),
  );
  const complete = submitted.every(
    (doc) =>
      doc?.reviewState?.isLatestSubmission &&
      doc.reviewState.manualReview?.decision === 'MANUALLY_REVIEWED' &&
      !doc.reviewState.manualReview.expired &&
      doc.reviewState.entityApproval.documentsCurrent,
  );
  const ready =
    complete &&
    submitted.every((doc) => doc?.reviewState?.entityApproval.ready) &&
    status === 'VERIFIED' &&
    feedback?.status === 'VERIFIED';
  return (
    <div role="status" className="space-y-2">
      <p className="font-bold">
        {ready
          ? 'Vehicle approved'
          : status === 'REJECTED'
            ? 'Vehicle rejected · action required'
            : complete
              ? 'Documents complete · Awaiting Admin approval'
              : 'Pending Admin Verification'}
      </p>
      <p className="text-sm">
        {ready
          ? 'Current document reviews and final approval are recorded.'
          : complete
            ? 'Your documents are reviewed. An Admin must explicitly approve the vehicle; no further document review is needed unless the evidence changes.'
            : 'Check the requirements below. Replace rejected or expired documents; otherwise wait for Admin review and final approval.'}
      </p>
      {status === 'REJECTED' && (
        <p className="break-words whitespace-pre-wrap">
          {feedback?.decision === 'REJECT'
            ? feedback.reason
            : 'Rejection reason unavailable. Refresh or contact your Admin.'}
        </p>
      )}
      <p className="text-xs text-ink-muted">
        Human document review, not issuer verification.
      </p>
    </div>
  );
}
