import { z } from 'zod';
import { pickupDeadline } from './pickup-code-state';
const instant = z
  .string()
  .refine((value) => Number.isFinite(Date.parse(value)), 'Invalid PIN timing');
const schema = z
  .object({
    consignmentId: z.uuid(),
    challengeId: z.uuid(),
    tripId: z.uuid(),
    issuedAt: instant,
    expiresAt: instant,
    reissueAt: instant,
    serverNow: instant,
    codeState: z.enum([
      'ACTIVE',
      'EXPIRED',
      'REVOKED',
      'VERIFIED',
      'EXHAUSTED',
    ]),
  })
  .refine(
    (s) =>
      Date.parse(s.expiresAt) - Date.parse(s.issuedAt) === 300000 &&
      Date.parse(s.reissueAt) - Date.parse(s.issuedAt) === 60000 &&
      Date.parse(s.serverNow) >= Date.parse(s.issuedAt),
  );
export type DeliveryCodeState = z.infer<typeof schema> & { receivedAt: number };
/** Missing/invalid timing stays unknown; only an explicit null means no code record. */
export function normalizeDeliveryCodeState(
  raw: unknown,
  consignmentId: string,
): DeliveryCodeState | null | undefined {
  if (raw === null) return null;
  const result = schema.safeParse(raw);
  return result.success && result.data.consignmentId === consignmentId
    ? { ...result.data, receivedAt: Date.now() }
    : undefined;
}
export function deliveryCodeDeadline(
  state: DeliveryCodeState,
  field: 'expiresAt' | 'reissueAt',
) {
  return pickupDeadline(state[field], state.serverNow, state.receivedAt);
}
