import { z } from 'zod';
const positive = z
  .string()
  .trim()
  .min(1, 'Enter the measured value.')
  .refine(
    (v) => Number.isFinite(Number(v)) && Number(v) > 0,
    'Use a positive measured value.',
  );
const integer = positive.refine(
  (v) => Number.isSafeInteger(Number(v)),
  'Use a whole package count.',
);
export const readyFormSchema = z.object({
  weightKg: positive,
  volumeM3: positive,
  packageCount: integer,
  packageEquivalent: positive,
  requiredBodyType: z
    .string()
    .trim()
    .max(80)
    .refine(
      (v) => !v || v.length >= 2,
      'Use at least two characters or leave body type empty.',
    ),
  refrigeration: z
    .enum(['', 'yes', 'no'])
    .refine((v) => v !== '', 'Declare whether refrigeration is required.'),
  hazmat: z
    .enum(['', 'yes', 'no'])
    .refine((v) => v !== '', 'Declare whether cargo is hazardous.'),
  maxPackageLengthM: z
    .string()
    .trim()
    .refine(
      (v) => !v || (Number.isFinite(Number(v)) && Number(v) > 0),
      'Use a positive maximum length or leave it empty.',
    ),
  confirmed: z
    .boolean()
    .refine(
      Boolean,
      'Confirm the measured cargo and exact booked pickup gate.',
    ),
});
export type ReadyValues = z.input<typeof readyFormSchema>;
export const selfDispatchFormSchema = z.object({
  vehicleRegistration: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase().replace(/\s+/g, ''))
    .pipe(
      z
        .string()
        .regex(/^[A-Z0-9-]{5,20}$/, 'Enter the actual vehicle registration.'),
    ),
  driverName: z.string().trim().min(2).max(160),
  driverPhoneE164: z
    .string()
    .trim()
    .regex(
      /^(?:\+[1-9]\d{7,14}|[6-9]\d{9})$/,
      'Use an E.164 number or ten-digit Indian mobile.',
    )
    .transform((v) => (v.startsWith('+') ? v : `+91${v}`)),
  confirmed: z
    .boolean()
    .refine(
      Boolean,
      'Confirm the seller-declared transport and cancellation of an unclaimed Fleet request.',
    ),
});
export type SelfDispatchValues = z.input<typeof selfDispatchFormSchema>;
export const sellerProofSchema = z.object({
  proofReference: z.string().trim().min(6).max(200),
  receiverName: z.string().trim().min(2).max(160),
  confirmed: z
    .boolean()
    .refine(
      Boolean,
      'Confirm this is actual seller-submitted delivery evidence.',
    ),
});
export type SellerProofValues = z.infer<typeof sellerProofSchema>;
export type { SellerPickupReadiness } from '../pickup-code-state';
export function readyPayload(v: z.output<typeof readyFormSchema>) {
  return {
    weightKg: Number(v.weightKg),
    volumeM3: Number(v.volumeM3),
    packageCount: Number(v.packageCount),
    packageEquivalent: Number(v.packageEquivalent),
    requiredBodyType: v.requiredBodyType || undefined,
    requiresRefrigeration: v.refrigeration === 'yes',
    isHazmat: v.hazmat === 'yes',
    maxPackageLengthM: v.maxPackageLengthM
      ? Number(v.maxPackageLengthM)
      : undefined,
  };
}
