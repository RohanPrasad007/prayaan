import { Router } from "express";
import { z } from "zod";
import { pool, transaction } from "../db.js";
import { ApiError, type AuthedRequest, asyncRoute, parse, requireBusiness } from "../http.js";
import { reportOrderDisputeSchema, updateOrderDisputeSchema } from "./order-dispute-schema.js";

const router = Router();
const uuid = z.uuid();

router.get("/order-disputes", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const businessId = parse(uuid, request.query.businessId);
  await requireBusiness(actor, businessId);
  const result = await pool.query(
    `select d.*,o.public_ref as order_public_ref from app.order_disputes d
     join app.orders o on o.id=d.order_id
     where d.buyer_business_id=$1 or d.seller_business_id=$1
     order by d.created_at desc,d.id desc limit 100`, [businessId],
  );
  response.json({ data: result.rows });
}));

router.post("/order-disputes", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const input = parse(reportOrderDisputeSchema, request.body);
  await requireBusiness(actor, input.businessId);
  const consignment = await pool.query(
    `select c.seller_business_id,o.buyer_business_id from app.consignments c
     join app.orders o on o.id=c.order_id where c.id=$1 and o.id=$2`,
    [input.consignmentId, input.orderId],
  );
  const party = consignment.rows[0];
  if (!party || ![party.seller_business_id, party.buyer_business_id].includes(input.businessId)) {
    throw new ApiError(404, "NOT_FOUND", "Order consignment not found");
  }
  const dispute = await transaction(async (client) => {
    const result = await client.query(
      `insert into app.order_disputes (order_id,consignment_id,buyer_business_id,seller_business_id,
         reported_by_business_id,reported_by_auth_user_id,category,title,description,desired_outcome)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning *`,
      [input.orderId, input.consignmentId, party.buyer_business_id, party.seller_business_id, input.businessId,
        actor.userId, input.category, input.title, input.description, input.desiredOutcome],
    );
    await client.query(
      "insert into app.outbox_events (kind,aggregate_id,payload) values ('ORDER_DISPUTE_REPORTED',$1,$2)",
      [result.rows[0].id, JSON.stringify({ businessId: input.businessId })],
    );
    return result.rows[0];
  });
  response.status(201).json({ data: dispute });
}));

router.get("/order-disputes/:disputeId", asyncRoute(async (request, response) => {
  const id = parse(uuid, request.params.disputeId);
  const result = await pool.query(
    `select d.*,o.public_ref as order_public_ref from app.order_disputes d
     join app.orders o on o.id=d.order_id where d.id=$1`, [id],
  );
  if (!result.rows[0]) throw new ApiError(404, "NOT_FOUND", "Order dispute not found");
  const updates = await pool.query(
    `select id,dispute_id,author_business_id,author_auth_user_id,message,created_at
     from app.order_dispute_updates where dispute_id=$1
     order by created_at,id limit 200`, [id],
  );
  response.json({ data: { ...result.rows[0], updates: updates.rows } });
}));

router.post("/order-disputes/:disputeId/updates", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const id = parse(uuid, request.params.disputeId);
  const input = parse(updateOrderDisputeSchema, request.body);
  await requireBusiness(actor, input.businessId);
  const update = await transaction(async (client) => {
    const result = await client.query(
      `select status,seller_business_id,buyer_business_id
       from app.order_disputes where id=$1`, [id],
    );
    const dispute = result.rows[0];
    if (!dispute || ![dispute.seller_business_id, dispute.buyer_business_id].includes(input.businessId)) {
      throw new ApiError(404, "NOT_FOUND", "Order dispute not found");
    }
    if (!['OPEN', 'UNDER_REVIEW'].includes(dispute.status)) {
      throw new ApiError(409, "DISPUTE_CLOSED", "This dispute no longer accepts updates");
    }
    const created = await client.query(
      `insert into app.order_dispute_updates (dispute_id,author_business_id,author_auth_user_id,message)
       values ($1,$2,$3,$4) returning *`, [id, input.businessId, actor.userId, input.message],
    );
    await client.query(
      "insert into app.outbox_events (kind,aggregate_id,payload) values ('ORDER_DISPUTE_REPLY_SENT',$1,$2)",
      [id, JSON.stringify({ businessId: input.businessId })],
    );
    return created.rows[0];
  });
  response.status(201).json({ data: update });
}));

export default router;
