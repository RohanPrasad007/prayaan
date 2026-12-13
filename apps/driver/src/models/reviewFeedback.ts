export interface FinalReviewFeedback {
  status: string;
  decision: 'APPROVE' | 'REJECT' | null;
  reason: string | null;
  decidedAt: string | null;
  officialVerification: false;
}
export interface KYCReviewDocument {
  id: string;
  documentType: string;
  status: string;
  reviewState: {
    isLatestSubmission: boolean;
    manualReview: {
      decision: 'MANUALLY_REVIEWED' | 'REJECTED' | 'SUSPECTED_FORGERY';
      reason: string;
      expired: boolean;
    } | null;
    entityApproval: { documentsCurrent: boolean; ready: boolean };
  } | null;
}
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
export function finalReviewFeedback(
  value: unknown,
): FinalReviewFeedback | null {
  if (
    !record(value) ||
    value.officialVerification !== false ||
    typeof value.status !== 'string' ||
    ![null, 'APPROVE', 'REJECT'].includes(
      value.decision as null | 'APPROVE' | 'REJECT',
    ) ||
    !(value.reason === null || typeof value.reason === 'string') ||
    !(value.decidedAt === null || typeof value.decidedAt === 'string')
  )
    return null;
  return {
    status: value.status,
    decision: value.decision as FinalReviewFeedback['decision'],
    reason: value.reason,
    decidedAt: value.decidedAt,
    officialVerification: false,
  };
}
export function kycReviewDocuments(value: unknown[]): KYCReviewDocument[] {
  const documents = new Map<string, KYCReviewDocument>();
  for (const raw of value) {
    if (
      !record(raw) ||
      typeof raw.id !== 'string' ||
      typeof raw.document_type !== 'string' ||
      typeof raw.status !== 'string'
    )
      continue;
    const state = raw.reviewState;
    if (record(state) && state.isLatestSubmission === false) continue;
    if (documents.has(raw.document_type)) continue;
    let reviewed: KYCReviewDocument['reviewState'] = null;
    if (
      record(state) &&
      state.officialVerification === false &&
      state.isLatestSubmission === true &&
      record(state.entityApproval) &&
      typeof state.entityApproval.documentsCurrent === 'boolean' &&
      typeof state.entityApproval.ready === 'boolean'
    ) {
      const manual = state.manualReview;
      if (
        manual === null ||
        (record(manual) &&
          ['MANUALLY_REVIEWED', 'REJECTED', 'SUSPECTED_FORGERY'].includes(
            manual.decision as string,
          ) &&
          typeof manual.reason === 'string' &&
          typeof manual.expired === 'boolean')
      )
        reviewed = {
          isLatestSubmission: true,
          entityApproval: {
            documentsCurrent: state.entityApproval.documentsCurrent,
            ready: state.entityApproval.ready,
          },
          manualReview:
            manual === null
              ? null
              : {
                  decision: manual.decision as
                    'MANUALLY_REVIEWED' | 'REJECTED' | 'SUSPECTED_FORGERY',
                  reason: manual.reason as string,
                  expired: manual.expired as boolean,
                },
        };
    }
    documents.set(raw.document_type, {
      id: raw.id,
      documentType: raw.document_type,
      status: raw.status,
      reviewState: reviewed,
    });
  }
  return [...documents.values()];
}
export function kycDocumentsComplete(
  documents: KYCReviewDocument[] | undefined,
): boolean {
  return ['AADHAAR_FRONT', 'DRIVING_LICENSE'].every((type) => {
    const doc = documents?.find((item) => item.documentType === type);
    return (
      doc?.status === 'READY' &&
      doc.reviewState?.isLatestSubmission &&
      doc.reviewState.manualReview?.decision === 'MANUALLY_REVIEWED' &&
      !doc.reviewState.manualReview.expired &&
      doc.reviewState.entityApproval.documentsCurrent
    );
  });
}
