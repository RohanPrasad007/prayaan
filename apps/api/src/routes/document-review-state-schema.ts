import { z } from 'zod';

export const documentReviewStateSchema = z.strictObject({
  submissionStatus: z.string(),
  isLatestSubmission: z.boolean(),
  manualReview: z
    .strictObject({
      decision: z.enum(['MANUALLY_REVIEWED', 'REJECTED', 'SUSPECTED_FORGERY']),
      reason: z.string(),
      reviewedAt: z.iso.datetime({ offset: true }),
      expiresOn: z.iso.date().nullable(),
      expired: z.boolean(),
    })
    .nullable(),
  entityApproval: z.strictObject({
    status: z.string(),
    documentsCurrent: z.boolean(),
    ready: z.boolean(),
    blockers: z.array(z.string()),
  }),
  officialVerification: z.literal(false),
});
