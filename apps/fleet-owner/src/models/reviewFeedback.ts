import { z } from 'zod';
export const reviewFeedbackSchema = z.strictObject({
  status: z.string(),
  decision: z.enum(['APPROVE', 'REJECT']).nullable(),
  reason: z.string().nullable(),
  decidedAt: z.iso.datetime({ offset: true }).nullable(),
  officialVerification: z.literal(false),
});
export type ReviewFeedback = z.infer<typeof reviewFeedbackSchema>;
