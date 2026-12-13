import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';

export async function finalizeDeliveryPin(
  q: Pick<PoolClient, 'query'>,
  tripId: string,
  consignmentId: string,
  handoffId: string,
  review?: Record<string, unknown>,
) {
  try {
    const result = await q.query(
      'select app.finalize_delivery_pin($1,$2,$3,$4) as receipt',
      [
        tripId,
        consignmentId,
        handoffId,
        review ? JSON.stringify(review) : null,
      ],
    );
    return result.rows[0].receipt as {
      tripId: string;
      consignmentId: string;
      tripStatus: string;
      consignmentStatus: 'DELIVERED';
      status: 'DELIVERED';
      codeVerified: true;
      buyerSignoffRequired: false;
      proofOfDeliveryId: string;
      receiptId: string;
      receivedAt: string;
      replayed: boolean;
    };
  } catch (error) {
    const code = error instanceof Error ? error.message : '';
    const reasons: Record<string, string> = {
      DELIVERY_RECEIPT_AMBIGUOUS:
        'Multiple historical PIN receipts need separate record-level review.',
      DELIVERY_RECEIPT_REQUIRED:
        'A verified PIN and its exact signed proof are required.',
      DELIVERY_DRIVER_REQUIRED:
        'Only the assigned Driver can complete this delivery PIN.',
      DELIVERY_BUYER_REQUIRED:
        'The PIN issuer must belong to this delivery’s Buyer.',
      INVALID_DELIVERY_STATE:
        'Refresh the current delivery state before verifying its PIN.',
      LEGACY_RECEIPT_RECONCILIATION_REQUIRED:
        'This earlier verified receipt needs reviewed reconciliation; do not request another PIN.',
      DELIVERY_RECONCILIATION_REVIEW_REQUIRED:
        'Historical receipt reconciliation requires explicit super-admin review and dispute clearance.',
      STALE_DELIVERY_RECONCILIATION:
        'Reviewed delivery facts changed; repeat the dry run.',
      DELIVERY_REVIEW_REQUIRED:
        'Resolve trip exceptions and assignment approvals before receipt.',
      DELIVERY_EVIDENCE_NOT_READY:
        'Save complete delivery evidence and quantities, and resolve outstanding reviews.',
      DELIVERY_PROOF_MISMATCH:
        'Use the signed proof prepared for this exact delivery.',
      DELIVERY_STOP_REVIEW_REQUIRED:
        'Historical stop progress requires separate correction review.',
      STOP_SEQUENCE_REQUIRED: 'Complete the preceding physical stops first.',
      SPLIT_RECEIPTS_INCOMPLETE:
        'Each allocated drop needs its own verified receipt.',
    };
    if (reasons[code]) throw new ApiError(409, code, reasons[code]);
    throw error;
  }
}
