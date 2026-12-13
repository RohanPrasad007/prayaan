import type { VendorPaymentReadiness } from '@vt/api-contract';
export type AdvanceReviewSummary = Pick<
  Partial<VendorPaymentReadiness>,
  | 'orderId'
  | 'orderVersion'
  | 'status'
  | 'advanceSchedule'
  | 'goodsSubtotalMinor'
  | 'freightTotalMinor'
  | 'totalMinor'
  | 'advanceDueMinor'
  | 'requiresCheckoutConsent'
  | 'freightByConsignment'
  | 'missingFreightConsignmentIds'
  | 'canPayAdvance'
>;
export function advanceReviewIssue(
  summary: AdvanceReviewSummary | null,
  bankMode = false,
): string {
  if (!summary)
    return 'Current order totals are unavailable. Refresh before continuing.';
  const fields = [
    summary.goodsSubtotalMinor,
    summary.freightTotalMinor,
    summary.totalMinor,
    ...(bankMode ? [] : [summary.advanceDueMinor]),
  ];
  if (fields.some((v) => typeof v !== 'string' || !/^\d+$/.test(v)))
    return 'Current order totals are incomplete. Refresh before continuing.';
  const total = BigInt(summary.totalMinor!);
  if (
    BigInt(summary.goodsSubtotalMinor!) + BigInt(summary.freightTotalMinor!) >
      total ||
    (!bankMode && BigInt(summary.advanceDueMinor!) > total)
  )
    return 'Current order totals are inconsistent. Refresh before continuing.';
  if (summary.missingFreightConsignmentIds?.length)
    return 'Current freight is unavailable for part of this order. Refresh before continuing.';
  return '';
}
/** Bind consent to actual commercial terms, not display ordering or a refresh timestamp. */
export function advanceReviewFingerprint(
  s: AdvanceReviewSummary | null,
): string {
  return JSON.stringify(
    s && {
      orderId: s.orderId,
      orderVersion: s.orderVersion,
      status: s.status,
      advanceSchedule: s.advanceSchedule,
      requiresCheckoutConsent: s.requiresCheckoutConsent,
      goods: s.goodsSubtotalMinor,
      freight: s.freightTotalMinor,
      total: s.totalMinor,
      due: s.advanceDueMinor,
      missing: [...(s.missingFreightConsignmentIds ?? [])].sort(),
      quotes: [...(s.freightByConsignment ?? [])].sort((a, b) =>
        a.consignmentId.localeCompare(b.consignmentId),
      ),
    },
  );
}
