'use client';
import type { FleetDocument } from '@/models';
import { latestDocuments } from '@/models/documentReview';
import type { ReviewFeedback } from '@/models/reviewFeedback';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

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
  const vt = useWorkflowMessages();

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
          ? vt('m7e8f0fb0b59c')
          : status === 'REJECTED'
            ? vt('m05087533f041')
            : complete
              ? vt('m1db456d60c68')
              : vt('mb9b310bddbf7')}
      </p>
      <p className="text-sm">
        {ready
          ? vt('m93d7441703ff')
          : complete
            ? vt('mb2b441e18e7d')
            : vt('m271e8b3bb708')}
      </p>
      {status === 'REJECTED' && (
        <p className="break-words whitespace-pre-wrap">
          {feedback?.decision === 'REJECT'
            ? feedback.reason
            : vt('m15976679dcb3')}
        </p>
      )}
      <p className="text-xs text-ink-muted">{vt('m5aa1be737918')}</p>
    </div>
  );
}
