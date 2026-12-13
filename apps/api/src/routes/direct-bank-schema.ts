import { z } from 'zod';

export const beneficiaryInputSchema = z.object({
  expectedVersion: z.number().int().nonnegative().optional(),
  accountHolder: z.string().trim().min(3).max(160),
  accountNumber: z.string().regex(/^[0-9]{6,20}$/),
  ifsc: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/),
});
export const bankInstructionInputSchema = z.object({
  purpose: z.enum(['GOODS', 'FREIGHT']),
});
export const bankReleaseInputSchema = z.object({
  fleetBusinessId: z.uuid().optional(),
});
export const beneficiaryAckSchema = z.object({
  verificationMethod: z.enum(['PHONE_CALL', 'IN_PERSON', 'KNOWN_BANK_CONTACT']),
  note: z.string().trim().min(10).max(500),
});
export const payerClaimSchema = z
  .object({
    utr: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{8,35}$/),
    amountMinor: z.string().regex(/^[1-9][0-9]{0,14}$/),
    paidAt: z.iso.datetime({ offset: true }),
    receiptPath: z.string().max(500).optional(),
    receiptMime: z
      .enum(['application/pdf', 'image/jpeg', 'image/png'])
      .optional(),
    receiptSizeBytes: z.number().int().positive().max(10_485_760).optional(),
  })
  .refine(
    (value) =>
      !value.receiptPath ||
      Boolean(value.receiptMime && value.receiptSizeBytes),
    { message: 'Receipt MIME and size are required with a receipt path' },
  );
export const payeeConfirmSchema = z.object({
  utr: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{8,35}$/),
  creditedAmountMinor: z.string().regex(/^[1-9][0-9]{0,14}$/),
  creditedAt: z.iso.datetime({ offset: true }),
  statementChecked: z.literal(true),
  note: z.string().trim().min(10).max(500),
});
export const paymentNoteSchema = z.object({
  note: z.string().trim().min(10).max(1000),
});
export const paymentPartyNoteSchema = paymentNoteSchema.extend({
  businessId: z.uuid().optional(),
});
export const receiptIntentSchema = z.object({
  mimeType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
  sizeBytes: z.number().int().positive().max(10_485_760),
});
