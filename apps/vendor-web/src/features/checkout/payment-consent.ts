import type { VendorPaymentReadiness } from '@vt/api-contract';
import type { SimulatePaymentParams } from '@/types/service-contracts';

export function currentCheckoutConsent(
  readiness: VendorPaymentReadiness,
): SimulatePaymentParams['checkoutConsent'] {
  if (!readiness.canPayAdvance)
    throw new Error(
      'This order is not ready for an advance. Refresh its current freight first.',
    );
  if (!readiness.requiresCheckoutConsent) {
    if (readiness.advanceSchedule === 'UPFRONT_20_TOTAL')
      throw new Error(
        'This order is missing its required price approval contract. Reload before paying.',
      );
    return undefined;
  }
  const rows = readiness.freightByConsignment ?? [];
  if (
    !readiness.orderVersion ||
    typeof readiness.totalMinor !== 'string' ||
    !/^\d+$/.test(readiness.totalMinor) ||
    !rows.length ||
    readiness.missingFreightConsignmentIds.length ||
    rows.some((p) => !p.estimateId || p.state === 'UNKNOWN') ||
    new Set(rows.map((p) => p.consignmentId)).size !== rows.length ||
    new Set(rows.map((p) => p.estimateId)).size !== rows.length
  )
    throw new Error(
      'The current order price is incomplete. Reload before approving payment.',
    );
  return {
    expectedOrderVersion: readiness.orderVersion,
    expectedTotalMinor: readiness.totalMinor,
    freightEstimateIds: rows.map((p) => p.estimateId!).sort(),
  };
}
