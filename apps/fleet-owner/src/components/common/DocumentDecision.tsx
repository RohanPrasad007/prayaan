'use client';
import type { DocumentReviewState } from '@/models/documentReview';
import {
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

export function DocumentDecision({
  state,
  entity = false,
}: {
  state?: DocumentReviewState | null;
  entity?: boolean;
}) {
  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

  if (!state)
    return <p className="text-xs text-ink-muted">{vt('mc8029fdd847c')}</p>;
  const review = state.manualReview;
  return (
    <div
      className="space-y-1 text-left text-xs whitespace-normal"
      data-testid="document-decision"
    >
      <p className="font-bold">
        {!state.isLatestSubmission ? vt('meacc84c8c2bb') : ''}
        {review
          ? review.decision === 'MANUALLY_REVIEWED'
            ? review.expired
              ? vt('m705e3079f7f1')
              : vt('maac989693909')
            : review.decision === 'SUSPECTED_FORGERY'
              ? vt('m748dad98571f')
              : vt('md412725d1e46')
          : state.submissionStatus === 'UPLOAD_PENDING'
            ? vt('me911b5073f42')
            : vt('maf1da1eb79d8')}
      </p>
      {review && (
        <>
          <p className="break-words whitespace-pre-wrap">{review.reason}</p>
          <p>
            {vt('mfad6057bb540')}{' '}
            {new Date(review.reviewedAt).toLocaleString(workflowLocale)}{' '}
            {vt('mff4398c85fd5')} {review.expiresOn || vt('m5237c96ac1a2')}
          </p>
        </>
      )}
      {entity && (
        <>
          <p>
            {vt('m97f984292fb4')}{' '}
            {state.entityApproval.status.replace(/_/g, ' ')} ·{' '}
            {state.entityApproval.ready
              ? vt('mfe4417ffcd10')
              : vt('mb2736ad9be90')}
          </p>
          {state.entityApproval.blockers.length > 0 && (
            <ul className="list-inside list-disc">
              {state.entityApproval.blockers.map((blocker) => (
                <li key={blocker}>{blocker.replace(/_/g, ' ')}</li>
              ))}
            </ul>
          )}
        </>
      )}
      <p className="text-ink-muted">{vt('mf6b0be14b557')}</p>
    </div>
  );
}
