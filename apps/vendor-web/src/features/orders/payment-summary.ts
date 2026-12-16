import { z } from 'zod';
const minor = z.string().regex(/^\d+$/).nullable();
export const paymentSummarySchema = z.object({
  basis: z.literal('SIMULATION_ONLY'),
  state: z.enum(['AVAILABLE', 'INCONSISTENT']),
  totalMinor: minor,
  advanceDueMinor: minor,
  scheduledBalanceMinor: minor,
  recordedAdvanceMinor: minor,
  recordedBalanceMinor: minor,
  remainingMinor: minor,
  balanceDueMinor: minor,
});
export type OrderPaymentSummary = z.infer<typeof paymentSummarySchema>;

export function formatPaymentMinor(value: string): string {
  if (!/^\d+$/.test(value)) return 'Unavailable';
  const exact = BigInt(value);
  return `\u20b9${(exact / 100n).toLocaleString('en-IN')}${exact % 100n ? '.' + (exact % 100n).toString().padStart(2, '0') : ''}`;
}
