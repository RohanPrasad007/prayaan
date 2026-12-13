import { verificationFeedbackSchema } from './verification-feedback-schema.js';
import { z } from 'zod';
export const verificationKindSchema = z.enum(['DRIVER', 'VEHICLE']);
export const entityVerificationInputSchema = z.strictObject({
  decision: z.enum(['APPROVE', 'REJECT']),
  reason: z.string().trim().min(5).max(1000),
  expectedRevision: z.number().int().nonnegative(),
});
export const verificationQueueResultSchema = z.object({
  data: z.array(
    z.object({
      kind: verificationKindSchema,
      id: z.uuid(),
      public_ref: z.string(),
      label: z.string(),
      owner_business_id: z.uuid(),
      business_name: z.string(),
      status: z.string(),
      revision: z.number().int().nonnegative(),
      required_documents: z.number().int().min(2).max(4),
      reviewed_documents: z.number().int().min(0).max(4),
      created_at: z.iso.datetime({ offset: true }),
      documents: z.array(
        z.object({
          id: z.uuid(),
          documentType: z.string(),
          uploaded: z.boolean(),
          current: z.boolean(),
          reviewDecision: z.string().nullable(),
        }),
      ),
    }),
  ),
  nextOffset: z.number().int().nonnegative().nullable(),
});
export const verificationDetailResultSchema = z.object({
  data: z.object({
    kind: verificationKindSchema,
    id: z.uuid(),
    publicRef: z.string(),
    finalDecision: verificationFeedbackSchema.nullable(),
    label: z.string(),
    ownerBusinessId: z.uuid(),
    businessName: z.string(),
    status: z.string(),
    revision: z.number().int().nonnegative(),
    documents: z.array(
      z.object({
        documentType: z.string(),
        required: z.boolean(),
        id: z.uuid().nullable(),
        uploaded: z.boolean(),
        reviewDecision: z.string().nullable(),
        reviewExpiresOn: z.iso.date().nullable(),
        current: z.boolean(),
        independent: z.boolean(),
      }),
    ),
    blockers: z.array(z.string()),
    canApprove: z.boolean(),
    officialVerification: z.literal(false),
  }),
});
export const verificationDecisionResultSchema = z.object({
  data: z.object({
    kind: verificationKindSchema,
    id: z.uuid(),
    status: z.enum(['APPROVED', 'VERIFIED', 'REJECTED']),
    revision: z.number().int().nonnegative(),
    auditId: z.uuid(),
    officialVerification: z.literal(false),
  }),
});
