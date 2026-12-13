import type { Pool } from 'pg';
import { ApiError } from './errors.js';

/** Recheck current server evidence at both code issuance and consumption. */
export async function requireDeliveryReceiptReady(
  q: Pick<Pool, 'query'>,
  tripId: string,
  consignmentId?: string,
) {
  const ready = await q.query<{ ready: boolean }>(
    `select coalesce(bool_and(app.consignment_delivery_receipt_ready(tc.trip_id,tc.consignment_id)),false) as ready
     from app.trip_consignments tc where tc.trip_id=$1 and ($2::uuid is null or tc.consignment_id=$2)`,
    [tripId, consignmentId ?? null],
  );
  if (ready.rows[0]?.ready !== true)
    throw new ApiError(
      409,
      'DELIVERY_EVIDENCE_NOT_READY',
      'Save this delivery’s item quantities, cargo photo and signed delivery proof, and resolve measurement reviews before confirming receipt',
    );
}
