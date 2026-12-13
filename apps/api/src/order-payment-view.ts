import { z } from 'zod';
const minor = z.string().regex(/^\d+$/).nullable();
export const orderPaymentSummarySchema = z.object({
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
type Row = Record<string, any>;
function money(value: unknown): bigint | null {
  if (typeof value === 'number' && !Number.isSafeInteger(value)) return null;
  return /^\d+$/.test(String(value)) ? BigInt(String(value)) : null;
}
export function successfulDemoPayment(row: Row) {
  return row.status === 'SUCCEEDED_DEMO' && row.demo === true;
}
/** Only buyer-order receipts may reduce the buyer's simulation ledger. Never bank credit. */
export function orderPaymentSummary(
  order: Row,
  records: Row[],
): z.infer<typeof orderPaymentSummarySchema> {
  const advances = records.filter(
    (r) => r.purpose === 'ADVANCE' && successfulDemoPayment(r),
  );
  const balances = records.filter(
    (r) => r.purpose === 'BALANCE' && successfulDemoPayment(r),
  );
  const total = money(order.total_minor),
    due = money(order.advance_due_minor);
  const advance = advances.length ? money(advances[0]!.amount_minor) : null;
  const balance = balances.length ? money(balances[0]!.amount_minor) : null;
  const invalid =
    total === null ||
    due === null ||
    advances.length > 1 ||
    balances.length > 1 ||
    (advances.length > 0 && advance === null) ||
    (balances.length > 0 && balance === null) ||
    (total !== null && due !== null && due > total) ||
    (total !== null && (advance ?? 0n) + (balance ?? 0n) > total) ||
    (balances.length > 0 && advances.length === 0);
  return {
    basis: 'SIMULATION_ONLY',
    state: invalid ? 'INCONSISTENT' : 'AVAILABLE',
    totalMinor: total?.toString() ?? null,
    advanceDueMinor: due?.toString() ?? null,
    scheduledBalanceMinor: !invalid ? (total! - due!).toString() : null,
    recordedAdvanceMinor: advance?.toString() ?? null,
    recordedBalanceMinor: balance?.toString() ?? null,
    remainingMinor: !invalid
      ? (total! - (advance ?? 0n) - (balance ?? 0n)).toString()
      : null,
    balanceDueMinor:
      !invalid && advance !== null && balance === null
        ? (total! - advance).toString()
        : null,
  };
}
