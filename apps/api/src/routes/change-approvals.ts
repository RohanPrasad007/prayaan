import { Router } from "express";
import { z } from "zod";
import { pool, transaction } from "../db.js";
import { ApiError, type AuthedRequest, asyncRoute, parse, requireBusiness } from "../http.js";
import { optionallyIdempotent } from "../idempotency.js";
import { rejectTripChangeSchema } from "./trip-exception-schema.js";

const router = Router();
const uuid = z.uuid();

router.get("/trips/:tripId/change-approvals", asyncRoute(async (request, response) => {
  const tripId = parse(uuid, request.params.tripId);
  const trip = await pool.query("select id from app.trips where id=$1", [tripId]);
  if (!trip.rowCount) throw new ApiError(404, "NOT_FOUND", "Trip not found");
  const rows = await pool.query(
    `select * from app.trip_change_approvals where trip_id=$1
     order by requested_at desc,business_id`, [tripId],
  );
  response.json({ data: rows.rows });
}));

router.post("/trips/:tripId/change-approvals/:approvalId/approve",
  optionallyIdempotent("APPROVE_TRIP_CHANGE"), asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const approvalId = parse(uuid, request.params.approvalId);
    const found = await pool.query(
      "select business_id from app.trip_change_approvals where id=$1 and trip_id=$2",
      [approvalId, tripId],
    );
    if (!found.rowCount) throw new ApiError(404, "NOT_FOUND", "Trip change approval not found");
    await requireBusiness(actor, found.rows[0].business_id, undefined, true);
    const approved = await transaction(async (client) => {
      const trip = await client.query("select status from app.trips where id=$1 for update", [tripId]);
      if (trip.rows[0]?.status !== "IN_PROGRESS") {
        throw new ApiError(409, "INVALID_TRIP_STATE", "Only in-progress trip changes can be approved");
      }
      const row = await client.query(
        "select * from app.trip_change_approvals where id=$1 and trip_id=$2 for update",
        [approvalId, tripId],
      );
      if (row.rows[0]?.status !== "PENDING") {
        throw new ApiError(409, "APPROVAL_NOT_PENDING", "This trip change is no longer pending");
      }
      const current = await client.query(
        `select 1 from app.driver_assignments where id=$1 and trip_id=$2
         and status='ACKNOWLEDGED'`, [row.rows[0].assignment_id, tripId],
      );
      if (!current.rowCount) {
        throw new ApiError(409, "ASSIGNMENT_NOT_ACKNOWLEDGED", "Replacement driver must acknowledge first");
      }
      const updated = await client.query(
        `update app.trip_change_approvals set status='APPROVED',approved_at=now(),
         approved_by_auth_user_id=$2 where id=$1 returning *`, [approvalId, actor.userId],
      );
      await client.query(
        "insert into app.trip_events (trip_id,actor_user_id,kind,details) values ($1,$2,'TRIP_CHANGE_APPROVED',$3)",
        [tripId, actor.userId, JSON.stringify({ approvalId, businessId: row.rows[0].business_id })],
      );
      const remaining = await client.query(
        `select 1 from app.trip_change_approvals p
         join app.driver_assignments a on a.id=p.assignment_id
         where p.trip_id=$1 and p.status in ('PENDING','REJECTED')
           and a.status='ACKNOWLEDGED' limit 1`, [tripId],
      );
      if (!remaining.rowCount) await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('TRIP_CHANGE_APPROVED',$1,$2)",
        [tripId, JSON.stringify({ assignmentId: row.rows[0].assignment_id })],
      );
      return updated.rows[0];
    });
    response.json({ data: approved });
  }));

router.post("/trips/:tripId/change-approvals/:approvalId/reject",
  optionallyIdempotent("REJECT_TRIP_CHANGE"), asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const approvalId = parse(uuid, request.params.approvalId);
    const input = parse(rejectTripChangeSchema, request.body);
    const found = await pool.query(
      "select business_id from app.trip_change_approvals where id=$1 and trip_id=$2",
      [approvalId, tripId],
    );
    if (!found.rowCount) throw new ApiError(404, "NOT_FOUND", "Trip change approval not found");
    await requireBusiness(actor, found.rows[0].business_id, undefined, true);
    const rejected = await transaction(async (client) => {
      const trip = await client.query("select status from app.trips where id=$1 for update", [tripId]);
      if (trip.rows[0]?.status !== "IN_PROGRESS") {
        throw new ApiError(409, "INVALID_TRIP_STATE", "Only in-progress trip changes can be rejected");
      }
      const row = await client.query(
        "select * from app.trip_change_approvals where id=$1 and trip_id=$2 for update",
        [approvalId, tripId],
      );
      if (row.rows[0]?.status !== "PENDING") {
        throw new ApiError(409, "APPROVAL_NOT_PENDING", "This trip change is no longer pending");
      }
      const active = await client.query(
        `select 1 from app.driver_assignments where id=$1 and trip_id=$2
         and status in ('PENDING_ACK','ACKNOWLEDGED')`, [row.rows[0].assignment_id, tripId],
      );
      if (!active.rowCount) throw new ApiError(409, "ASSIGNMENT_NOT_ACTIVE", "Replacement assignment is no longer active");
      const updated = await client.query(
        `update app.trip_change_approvals set status='REJECTED',rejected_at=now(),
         rejected_by_auth_user_id=$2,rejection_reason=$3 where id=$1 returning *`,
        [approvalId, actor.userId, input.reason],
      );
      await client.query(
        "insert into app.trip_events (trip_id,actor_user_id,kind,details) values ($1,$2,'TRIP_CHANGE_REJECTED',$3)",
        [tripId, actor.userId, JSON.stringify({ approvalId, businessId: row.rows[0].business_id,
          reason: input.reason })],
      );
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('TRIP_CHANGE_REJECTED',$1,$2)",
        [tripId, JSON.stringify({ assignmentId: row.rows[0].assignment_id,
          businessId: row.rows[0].business_id })],
      );
      return updated.rows[0];
    });
    response.json({ data: rejected });
  }));

export default router;
