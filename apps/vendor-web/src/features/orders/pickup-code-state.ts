import { z } from 'zod';
const instant = z.iso.datetime();
export const pickupReadinessSchema = z
  .object({
    consignmentId: z.uuid(),
    consignmentStatus: z.string(),
    cargoReady: z.boolean(),
    quoteState: z.enum(['AWAITING_FLEET', 'AWAITING_BUYER', 'ACCEPTED']),
    assignmentReady: z.boolean(),
    tripId: z.uuid().nullable(),
    canIssueCode: z.boolean(),
    blocker: z
      .object({
        code: z.string().optional(),
        responsibleRole: z.string(),
        action: z.string(),
      })
      .nullable(),
    serverNow: instant,
    codeState: z.enum(['NONE', 'ACTIVE', 'EXPIRED', 'REVOKED', 'VERIFIED']),
    challengeId: z.uuid().nullable(),
    codeExpiresAt: instant.nullable(),
    reissueAt: instant.nullable(),
    retryAfterSeconds: z.number().int().min(0).max(60),
  })
  .refine(
    (s) =>
      !s.canIssueCode ||
      (s.cargoReady &&
        s.assignmentReady &&
        s.tripId &&
        s.quoteState === 'ACCEPTED' &&
        s.codeState !== 'VERIFIED' &&
        s.retryAfterSeconds === 0 &&
        s.blocker === null),
    'Pickup permission is inconsistent; refresh prerequisites.',
  );
export type SellerPickupReadiness = z.infer<typeof pickupReadinessSchema>;
export const issuedPickupSchema = z
  .object({
    challengeId: z.uuid(),
    tripId: z.uuid(),
    code: z.string().regex(/^\d{6}$/),
    expiresInSeconds: z.number().int().positive().max(300),
    issuedAt: instant,
    expiresAt: instant,
    reissueAt: instant,
    serverNow: instant,
  })
  .refine(
    (s) =>
      Date.parse(s.expiresAt) - Date.parse(s.issuedAt) === 300000 &&
      Date.parse(s.reissueAt) - Date.parse(s.issuedAt) === 60000 &&
      Date.parse(s.serverNow) >= Date.parse(s.issuedAt) &&
      Date.parse(s.serverNow) < Date.parse(s.expiresAt),
    'Pickup PIN timing is unconfirmed; refresh before retrying.',
  );
/** Anchor server timestamps to receipt time, independent of the browser wall clock. */
export function pickupDeadline(
  target: string | null,
  serverNow: string,
  receivedAt: number,
) {
  return target ? receivedAt + Date.parse(target) - Date.parse(serverNow) : 0;
}
