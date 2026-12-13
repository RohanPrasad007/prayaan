import { z } from 'zod';

export const ewayDecisionInputSchema = z.discriminatedUnion('applicability', [
  z.object({
    expectedVersion: z.number().int().nonnegative().optional(),
    applicability: z.literal('NOT_REQUIRED'),
    reason: z.string().trim().min(10).max(1000),
  }),
  z.object({
    expectedVersion: z.number().int().nonnegative().optional(),
    applicability: z.literal('REQUIRED'),
    reason: z.string().trim().min(10).max(1000),
    generatorBusinessId: z.uuid(),
    generatorRole: z.enum(['SELLER', 'BUYER', 'TRANSPORTER']),
    generatorIdentifier: z.string().trim().min(4).max(30),
  }),
]);
export const ewayBillInputSchema = z.object({
  expectedDecisionVersion: z.number().int().positive().optional(),
  billNumber: z.string().regex(/^\d{12}$/),
  invoiceReference: z.string().trim().min(2).max(120),
  issuedAt: z.iso.datetime({ offset: true }),
  validUntil: z.iso.datetime({ offset: true }),
  vehicleNumber: z.string().trim().min(5).max(20),
  mimeType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
  sizeBytes: z.number().int().positive().max(10_485_760),
});
export const ewayReviewInputSchema = z.object({
  decision: z.enum(['MANUALLY_REVIEWED', 'REJECTED']),
  note: z.string().trim().min(10).max(1000),
});
export const ewayCancelInputSchema = z.object({
  reason: z.string().trim().min(10).max(1000),
});
