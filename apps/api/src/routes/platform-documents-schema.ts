import { z } from 'zod';

export const manualDocumentReviewInputSchema = z.strictObject({
  decision: z.enum(['MANUALLY_REVIEWED', 'REJECTED', 'SUSPECTED_FORGERY']),
  checksPerformed: z.array(z.string().trim().min(3).max(160)).min(1).max(12),
  reason: z.string().trim().min(5).max(1000),
  expiresOn: z.iso.date().nullable().optional(),
});
