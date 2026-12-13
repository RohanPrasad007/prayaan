import type { DocumentReviewState } from '@/models/documentReview';

export function DocumentDecision({
  state,
  entity = false,
}: {
  state?: DocumentReviewState | null;
  entity?: boolean;
}) {
  if (!state)
    return (
      <p className="text-xs text-ink-muted">
        Current review decision unavailable. Refresh to check.
      </p>
    );
  const review = state.manualReview;
  return (
    <div
      className="space-y-1 text-left text-xs whitespace-normal"
      data-testid="document-decision"
    >
      <p className="font-bold">
        {!state.isLatestSubmission ? 'Historical submission · ' : ''}
        {review
          ? review.decision === 'MANUALLY_REVIEWED'
            ? review.expired
              ? 'Manual review expired'
              : 'Manually reviewed'
            : review.decision === 'SUSPECTED_FORGERY'
              ? 'Suspected forgery · independent Admin resolution required'
              : 'Rejected · upload replacement'
          : state.submissionStatus === 'UPLOAD_PENDING'
            ? 'Upload incomplete'
            : 'Awaiting independent manual review'}
      </p>
      {review && (
        <>
          <p className="break-words whitespace-pre-wrap">{review.reason}</p>
          <p>
            Reviewed {new Date(review.reviewedAt).toLocaleString('en-IN')} ·
            Review expiry (India): {review.expiresOn || 'Not applicable'}
          </p>
        </>
      )}
      {entity && (
        <>
          <p>
            Entity approval: {state.entityApproval.status.replace(/_/g, ' ')} ·{' '}
            {state.entityApproval.ready
              ? 'Current required document reviews and entity approval recorded'
              : 'Approval requirements outstanding'}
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
      <p className="text-ink-muted">
        Manual inspection; no government or issuer verification.
      </p>
    </div>
  );
}
