import {
  finalReviewFeedback,
  kycDocumentsComplete,
  kycReviewDocuments,
} from '../models/reviewFeedback';
const state = {
  officialVerification: false,
  isLatestSubmission: true,
  manualReview: {
    decision: 'MANUALLY_REVIEWED',
    reason: 'Reviewed actual evidence',
    expired: false,
  },
  entityApproval: { documentsCurrent: true, ready: false },
};
function doc(type: string, override = {}) {
  return {
    id: type,
    document_type: type,
    status: 'READY',
    reviewState: state,
    ...override,
  };
}
it('distinguishes completed document review from final approval and does not require optional back', () => {
  expect(
    kycDocumentsComplete(
      kycReviewDocuments([doc('AADHAAR_FRONT'), doc('DRIVING_LICENSE')]),
    ),
  ).toBe(true);
  expect(kycDocumentsComplete(kycReviewDocuments([doc('AADHAAR_FRONT')]))).toBe(
    false,
  );
});
it('never selects a historical pass behind an incomplete replacement or expired/rejected evidence', () => {
  for (const replacement of [
    doc('AADHAAR_FRONT', { status: 'UPLOAD_PENDING' }),
    doc('AADHAAR_FRONT', {
      reviewState: {
        ...state,
        manualReview: { ...state.manualReview, expired: true },
      },
    }),
    doc('AADHAAR_FRONT', {
      reviewState: {
        ...state,
        manualReview: { ...state.manualReview, decision: 'REJECTED' },
      },
    }),
  ]) {
    const docs = kycReviewDocuments([
      replacement,
      doc('AADHAAR_FRONT', {
        reviewState: { ...state, isLatestSubmission: false },
      }),
      doc('DRIVING_LICENSE'),
    ]);
    expect(kycDocumentsComplete(docs)).toBe(false);
  }
});
it('unavailable or malformed feedback cannot become a positive decision', () => {
  expect(
    finalReviewFeedback({ status: 'APPROVED', officialVerification: true }),
  ).toBeNull();
  expect(finalReviewFeedback(null)).toBeNull();
  expect(
    finalReviewFeedback({
      status: 'REJECTED',
      decision: 'REJECT',
      reason: 'Replace the unreadable image',
      decidedAt: null,
      officialVerification: false,
    })?.reason,
  ).toBe('Replace the unreadable image');
  expect(
    kycDocumentsComplete(
      kycReviewDocuments([
        doc('AADHAAR_FRONT', {
          reviewState: {
            ...state,
            manualReview: { decision: 'MANUALLY_REVIEWED' },
          },
        }),
        doc('DRIVING_LICENSE'),
      ]),
    ),
  ).toBe(false);
});
