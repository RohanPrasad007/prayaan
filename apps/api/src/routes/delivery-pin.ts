import { createHmac, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  asyncRoute,
  parse,
  requireBusiness,
  type AuthedRequest,
} from '../http.js';
import { requireDriver } from './fleet.js';
import { config } from '../config.js';
import { optionallyIdempotent } from '../idempotency.js';
import { rejectWholePooledDelivery } from '../pool-stop-execution.js';
import { requireDeliveryReceiptReady } from '../delivery-receipt-readiness.js';
import { finalizeDeliveryPin } from '../delivery-pin-receipt.js';

const router = Router();
function matches(id: string, otp: string, expectedHash: string) {
  const actual = createHmac('sha256', config.DRIVER_ACTIVATION_PEPPER)
    .update(`delivery-handoff:${id}:${otp}`)
    .digest();
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
function verify(scoped: boolean) {
  return asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor,
      driver = await requireDriver(actor),
      tripId = parse(z.uuid(), request.params.tripId);
    const selected = scoped
      ? parse(z.uuid(), request.params.consignmentId)
      : null;
    if (!scoped) await rejectWholePooledDelivery(pool, tripId);
    const input = parse(
      z.object({ otp: z.string().regex(/^\d{6}$/), evidenceId: z.uuid() }),
      request.body,
    );
    const receipt = await transaction(async (q) => {
      const t = (
        await q.query('select status from app.trips where id=$1 for update', [
          tripId,
        ])
      ).rows[0];
      const cargo = (
        await q.query(
          `select c.id,c.status from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id
    where tc.trip_id=$1 and ($2::uuid is null or c.id=$2) for update of c`,
          [tripId, selected],
        )
      ).rows;
      if (cargo.length !== 1)
        throw new ApiError(
          409,
          'EXACT_DELIVERY_REQUIRED',
          'Select this exact consignment before verifying its PIN.',
        );
      const c = cargo[0];
      const assignment = await q.query(
        "select status from app.driver_assignments where trip_id=$1 and driver_id=$2 and status in('ACKNOWLEDGED','COMPLETED')",
        [tripId, driver.id],
      );
      if (!assignment.rowCount)
        throw new ApiError(
          403,
          'TRIP_ACCESS_DENIED',
          'Current assigned Driver required.',
        );
      if (c.status !== 'DELIVERED') {
        if (
          !['IN_PROGRESS', 'DELIVERY_PENDING_CONFIRMATION'].includes(
            t?.status,
          ) ||
          c.status !== 'DELIVERY_PENDING_CONFIRMATION' ||
          assignment.rows[0].status !== 'ACKNOWLEDGED'
        )
          throw new ApiError(
            409,
            'INVALID_DELIVERY_STATE',
            'Submit this delivery’s quantities and proof before verifying its PIN.',
          );
        await requireDeliveryReceiptReady(q, tripId, c.id);
      }
      const h = (
        await q.query(
          `select * from app.delivery_handoff_codes where trip_id=$1 and revoked_at is null
    and (consignment_id=$2 or (consignment_id is null and (select count(*) from app.trip_consignments where trip_id=$1)=1))
    order by created_at desc,id desc limit 1 for update`,
          [tripId, c.id],
        )
      ).rows[0];
      if (!h)
        throw new ApiError(
          403,
          'INVALID_DELIVERY_CODE',
          'Invalid or expired delivery PIN.',
        );
      if (h.consumed_at) {
        if (
          h.verified_by_driver_id !== driver.id ||
          h.verified_evidence_id !== input.evidenceId ||
          !matches(h.id, input.otp, h.code_hash)
        )
          throw new ApiError(
            403,
            'INVALID_DELIVERY_CODE',
            'This receipt does not match the selected Driver and proof.',
          );
        if (c.status !== 'DELIVERED')
          throw new ApiError(
            409,
            'LEGACY_RECEIPT_RECONCILIATION_REQUIRED',
            'This earlier verified receipt needs reviewed reconciliation; do not request another PIN.',
          );
        return finalizeDeliveryPin(q, tripId, c.id, h.id);
      }
      if (
        !['IN_PROGRESS', 'DELIVERY_PENDING_CONFIRMATION'].includes(t?.status) ||
        c.status !== 'DELIVERY_PENDING_CONFIRMATION' ||
        assignment.rows[0].status !== 'ACKNOWLEDGED'
      )
        throw new ApiError(
          409,
          'INVALID_DELIVERY_STATE',
          'Submit this delivery’s quantities and proof before verifying its PIN.',
        );
      const split = await q.query(
        "select 1 from app.consignment_split_plans where consignment_id=$1 and status='ACTIVE'",
        [c.id],
      );
      if (split.rowCount)
        throw new ApiError(
          409,
          'SPLIT_RECEIPT_REQUIRED',
          'Verify the PIN for the exact allocated drop.',
        );
      const proof = await q.query(
        `select 1 from app.evidence_records e join app.media_assets m on m.id=e.media_asset_id and m.status='READY'
    where e.id=$1 and e.trip_id=$2 and e.driver_id=$3 and e.kind='DELIVERY'`,
        [input.evidenceId, tripId, driver.id],
      );
      const prepared = (
        await q.query(
          `select details from app.trip_events where trip_id=$1 and
    ((kind='POOL_STOP_PREPARED' and details->>'consignmentId'=$2 and details->>'kind'='DROP') or
     (kind='DELIVERY_SUBMITTED' and (select count(*) from app.trip_consignments where trip_id=$1)=1))
    order by created_at desc,id desc limit 1`,
          [tripId, c.id],
        )
      ).rows[0]?.details;
      if (!proof.rowCount || prepared?.evidenceId !== input.evidenceId)
        throw new ApiError(
          409,
          'DELIVERY_PROOF_MISMATCH',
          'Use the saved signed proof prepared for this exact delivery.',
        );
      if (h.attempts >= 5 || new Date(h.expires_at) <= new Date())
        throw new ApiError(
          403,
          'INVALID_DELIVERY_CODE',
          'Invalid or expired delivery PIN.',
        );
      if (!matches(h.id, input.otp, h.code_hash)) {
        await q.query(
          'update app.delivery_handoff_codes set attempts=attempts+1 where id=$1',
          [h.id],
        );
        return null; // Commit the failed-attempt counter without consuming the PIN.
      }
      await q.query(
        'update app.delivery_handoff_codes set consumed_at=now(),verified_by_driver_id=$2,verified_evidence_id=$3 where id=$1',
        [h.id, driver.id, input.evidenceId],
      );
      await q.query(
        "insert into app.trip_events(trip_id,actor_user_id,kind,details) values($1,$2,'DELIVERY_CODE_VERIFIED',$3)",
        [
          tripId,
          actor.userId,
          JSON.stringify({
            consignmentId: c.id,
            evidenceId: input.evidenceId,
            receiptId: h.id,
            receiptMethod: 'BUYER_PIN',
          }),
        ],
      );
      return finalizeDeliveryPin(q, tripId, c.id, h.id);
    });
    if (!receipt)
      throw new ApiError(
        403,
        'INVALID_DELIVERY_CODE',
        'Invalid or expired delivery PIN.',
      );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: receipt });
  });
}
router.post(
  '/driver/trips/:tripId/verify-delivery-otp',
  optionallyIdempotent('DRIVER_VERIFY_DELIVERY'),
  verify(false),
);
router.post(
  '/driver/trips/:tripId/consignments/:consignmentId/verify-delivery-otp',
  optionallyIdempotent('DRIVER_VERIFY_CONSIGNMENT_DELIVERY'),
  verify(true),
);

// Compatibility reads only. An obsolete email action cannot complete anything.
function confirmed(scoped: boolean) {
  return asyncRoute(async (request, response) => {
    const tripId = parse(z.uuid(), request.params.tripId),
      selected = scoped ? parse(z.uuid(), request.params.consignmentId) : null;
    if (!scoped) await rejectWholePooledDelivery(pool, tripId);
    const rows = (
      await pool.query(
        `select c.id,c.status,o.buyer_business_id,t.status as trip_status from app.trip_consignments tc
  join app.consignments c on c.id=tc.consignment_id join app.orders o on o.id=c.order_id join app.trips t on t.id=tc.trip_id
  where tc.trip_id=$1 and ($2::uuid is null or c.id=$2)`,
        [tripId, selected],
      )
    ).rows;
    if (rows.length !== 1)
      throw new ApiError(404, 'NOT_FOUND', 'Exact delivery not found.');
    const c = rows[0];
    await requireBusiness(
      (request as AuthedRequest).actor,
      c.buyer_business_id,
      'BUYER',
    );
    if (c.status !== 'DELIVERED')
      throw new ApiError(
        409,
        'DELIVERY_PIN_REQUIRED',
        'Successful Driver verification of this Buyer’s PIN completes receipt. An earlier verified pending receipt needs reviewed reconciliation.',
      );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        tripId,
        consignmentId: c.id,
        status: 'DELIVERED',
        tripStatus: c.trip_status,
        consignmentStatus: 'DELIVERED',
        buyerSignoffRequired: false,
      },
    });
  });
}
router.post('/trips/:tripId/confirm-delivery', confirmed(false));
router.post(
  '/trips/:tripId/consignments/:consignmentId/confirm-delivery',
  confirmed(true),
);
export default router;
