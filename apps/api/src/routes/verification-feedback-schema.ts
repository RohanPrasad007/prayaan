import { z } from 'zod';
export const verificationFeedbackSchema = z.strictObject({
  status: z.string(),
  decision: z.enum(['APPROVE', 'REJECT']).nullable(),
  reason: z.string().nullable(),
  decidedAt: z.iso.datetime({ offset: true }).nullable(),
  officialVerification: z.literal(false),
});
export const verificationFeedbackResultSchema = z.object({
  data: verificationFeedbackSchema,
});
