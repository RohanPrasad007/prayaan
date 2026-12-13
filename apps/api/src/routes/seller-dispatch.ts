import { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import { consumeActionConfirmation } from '../action-confirmations.js';
import { idempotent } from '../idempotency.js';
import { requireSellerDispatchCredit } from '../seller-dispatch-credit.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from '../http.js';

const router = Router();
const uuid = z.uuid();

router.post(
  '/consignments/:consignmentId/self-dispatch',
  idempotent('SELLER_SELF_DISPATCH'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const consignmentId = parse(uuid, request.params.consignmentId);
    const input = parse(
      z.object({
        vehicleRegistration: z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z0-9 -]{5,20}$/),
        driverName: z.string().trim().min(2).max(160),
        driverPhoneE164: z.string().regex(/^\+[1-9]\d{7,14}$/),
      }),
      request.body,
    );
    const lookup = await pool.query(
      'select seller_business_id,order_id from app.consignments where id=$1',
      [consignmentId],
    );
    if (!lookup.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
    await requireBusiness(actor, lookup.rows[0].seller_business_id, 'SELLER');
    const dispatched = await transaction(async (client) => {
      // Match delivery confirmation/payment lock order across a multi-seller order.
      const order = await client.query(
        'select * from app.orders where id=$1 for update',
        [lookup.rows[0].order_id],
      );
      const consignment = await client.query(
        'select * from app.consignments where id=$1 for update',
        [consignmentId],
      );
      const row = consignment.rows[0];
      if (row?.status !== 'READY' || !row.is_cargo_ready)
        throw new ApiError(
          409,
          'CONSIGNMENT_NOT_READY',
          'Seller readiness required',
        );
      if (
        !['CONFIRMED', 'IN_TRANSIT', 'DELIVERY_PENDING_CONFIRMATION'].includes(
          order.rows[0]?.status,
        )
      )
        throw new ApiError(
          409,
          'ADVANCE_REQUIRED',
          'A released, uncancelled order is required',
        );
      const setting = await client.query(
        'select self_dispatch_enabled from app.businesses where id=$1 for share',
        [row.seller_business_id],
      );
      if (!setting.rows[0]?.self_dispatch_enabled)
        throw new ApiError(
          403,
          'SELF_DISPATCH_DISABLED',
          'Seller has not enabled self-dispatch',
        );
      await requireSellerDispatchCredit(client, consignmentId);
      const trip = await client.query(
        'select 1 from app.trip_consignments where consignment_id=$1 limit 1',
        [consignmentId],
      );
      if (trip.rowCount)
        throw new ApiError(
          409,
          'FLEET_TRIP_EXISTS',
          'Consignment is already assigned to a fleet trip',
        );
      const requestRow = await client.query(
        'select id,status from app.transport_requests where consignment_id=$1 for update',
        [consignmentId],
      );
      if (requestRow.rows[0] && requestRow.rows[0].status !== 'OPEN') {
        throw new ApiError(
          409,
          'FLEET_REQUEST_CLAIMED',
          'A fleet has already claimed this consignment',
        );
      }
      if (requestRow.rows[0])
        await client.query(
          "update app.transport_requests set status='CANCELLED' where id=$1 and status='OPEN'",
          [requestRow.rows[0].id],
        );
      const result = await client.query(
        `insert into app.seller_dispatches
         (consignment_id,order_id,seller_business_id,vehicle_registration,driver_name,driver_phone_e164,dispatched_by)
       values ($1,$2,$3,$4,$5,$6,$7) returning *`,
        [
          consignmentId,
          row.order_id,
          row.seller_business_id,
          input.vehicleRegistration,
          input.driverName,
          input.driverPhoneE164,
          actor.userId,
        ],
      );
      await client.query(
        "update app.consignments set status='IN_TRANSIT',version=version+1 where id=$1",
        [consignmentId],
      );
      await client.query(
        "update app.orders set status='IN_TRANSIT',version=version+1 where id=$1 and status='CONFIRMED'",
        [row.order_id],
      );
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('SELLER_SELF_DISPATCHED',$1,$2)",
        [consignmentId, JSON.stringify({ orderId: row.order_id })],
      );
      return result.rows[0];
    });
    response.status(201).json({
      data: dispatched,
      notice:
        'Seller-declared vehicle and driver; no official RC or DL verification',
    });
  }),
);

router.post(
  '/consignments/:consignmentId/self-dispatch/submit-delivery',
  idempotent('SELLER_SUBMIT_DELIVERY'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const consignmentId = parse(uuid, request.params.consignmentId);
    const input = parse(
      z.object({
        proofReference: z.string().trim().min(6).max(200),
        receiverName: z.string().trim().min(2).max(160),
      }),
      request.body,
    );
    const found = await pool.query(
      'select seller_business_id,order_id from app.seller_dispatches where consignment_id=$1',
      [consignmentId],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Seller dispatch not found');
    await requireBusiness(actor, found.rows[0].seller_business_id, 'SELLER');
    const submitted = await transaction(async (client) => {
      const currentOrder = await client.query(
        'select status from app.orders where id=$1 for update',
        [found.rows[0].order_id],
      );
      const cargo = await client.query(
        'select status from app.consignments where id=$1 for update',
        [consignmentId],
      );
      if (
        currentOrder.rows[0]?.status === 'CANCELLED' ||
        cargo.rows[0]?.status !== 'IN_TRANSIT'
      )
        throw new ApiError(
          409,
          'INVALID_DISPATCH_STATE',
          'Active in-transit consignment required',
        );
      const dispatch = await client.query(
        'select * from app.seller_dispatches where consignment_id=$1 for update',
        [consignmentId],
      );
      if (dispatch.rows[0]?.status !== 'IN_TRANSIT')
        throw new ApiError(
          409,
          'INVALID_DISPATCH_STATE',
          'Dispatch is not in transit',
        );
      const result = await client.query(
        `update app.seller_dispatches set status='DELIVERY_PENDING_CONFIRMATION',proof_reference=$2,
         receiver_name=$3,submitted_at=now() where consignment_id=$1 returning *`,
        [consignmentId, input.proofReference, input.receiverName],
      );
      await client.query(
        "update app.consignments set status='DELIVERY_PENDING_CONFIRMATION',version=version+1 where id=$1",
        [consignmentId],
      );
      await client.query(
        "update app.orders set status='DELIVERY_PENDING_CONFIRMATION',version=version+1 where id=$1 and status='IN_TRANSIT'",
        [dispatch.rows[0].order_id],
      );
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('SELLER_DELIVERY_SUBMITTED',$1,$2)",
        [consignmentId, JSON.stringify({ orderId: dispatch.rows[0].order_id })],
      );
      return result.rows[0];
    });
    response.json({ data: submitted });
  }),
);

router.post(
  '/consignments/:consignmentId/self-dispatch/confirm-delivery',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const consignmentId = parse(uuid, request.params.consignmentId);
    const input = parse(
      z.object({ confirmationId: uuid.optional() }),
      request.body ?? {},
    );
    const found = await pool.query(
      'select order_id from app.seller_dispatches where consignment_id=$1',
      [consignmentId],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Seller dispatch not found');
    const order = await pool.query(
      'select buyer_business_id from app.orders where id=$1',
      [found.rows[0].order_id],
    );
    await requireBusiness(actor, order.rows[0].buyer_business_id, 'BUYER');
    const confirmed = await transaction(async (client) => {
      const orderRow = await client.query(
        'select * from app.orders where id=$1 for update',
        [found.rows[0].order_id],
      );
      const consignment = await client.query(
        'select * from app.consignments where id=$1 for update',
        [consignmentId],
      );
      const dispatch = await client.query(
        'select * from app.seller_dispatches where consignment_id=$1 for update',
        [consignmentId],
      );
      if (
        orderRow.rows[0]?.status === 'CANCELLED' ||
        consignment.rows[0]?.status !== 'DELIVERY_PENDING_CONFIRMATION' ||
        dispatch.rows[0]?.status !== 'DELIVERY_PENDING_CONFIRMATION' ||
        !dispatch.rows[0].proof_reference
      ) {
        throw new ApiError(
          409,
          'INVALID_DELIVERY_STATE',
          'Submitted delivery proof required',
        );
      }
      await consumeActionConfirmation(
        client,
        actor,
        input.confirmationId,
        'CONFIRM_DELIVERY',
        consignmentId,
        Number(consignment.rows[0].version),
      );
      const result = await client.query(
        "update app.seller_dispatches set status='DELIVERED',confirmed_by=$2,confirmed_at=now() where consignment_id=$1 returning *",
        [consignmentId, actor.userId],
      );
      await client.query(
        "update app.consignments set status='DELIVERED',version=version+1 where id=$1",
        [consignmentId],
      );
      await client.query(
        `update app.orders o set status='DELIVERED',version=version+1 where o.id=$1
       and not exists (select 1 from app.consignments c where c.order_id=o.id and c.status not in ('DELIVERED','CANCELLED'))`,
        [found.rows[0].order_id],
      );
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('SELLER_CONSIGNMENT_DELIVERED',$1,$2)",
        [consignmentId, JSON.stringify({ orderId: found.rows[0].order_id })],
      );
      return result.rows[0];
    });
    response.json({ data: confirmed });
  }),
);

export default router;
