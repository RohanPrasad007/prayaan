import { Router } from "express";
import { z } from "zod";
import { pool, transaction } from "../db.js";
import { ApiError, type AuthedRequest, asyncRoute, parse, requireBusiness } from "../http.js";
import { optionallyIdempotent } from "../idempotency.js";
import { requireDriver } from "./fleet.js";
import { reportTripExceptionSchema, resolveTripExceptionSchema } from "./trip-exception-schema.js";

const router = Router();
const uuid = z.uuid();

router.post("/driver/trips/:tripId/exceptions", optionallyIdempotent("DRIVER_TRIP_EXCEPTION"), asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const driver = await requireDriver(actor);
  const tripId = parse(uuid, request.params.tripId);
  const input = parse(reportTripExceptionSchema, request.body);
  const reported = await transaction(async (client) => {
    const trip = await client.query("select status from app.trips where id=$1 for update", [tripId]);
    if (trip.rows[0]?.status !== "IN_PROGRESS") throw new ApiError(409, "INVALID_TRIP_STATE", "Only an in-progress trip accepts an exception");
    const assignment = await client.query(
      `select id from app.driver_assignments where trip_id=$1 and driver_id=$2
       and status='ACKNOWLEDGED' order by created_at desc limit 1`, [tripId, driver.id],
    );
    if (!assignment.rows[0]) throw new ApiError(403, "TRIP_ACCESS_DENIED", "Active assignment required");
    const created = await client.query(
      `insert into app.trip_exceptions
         (trip_id,assignment_id,driver_id,reported_by_auth_user_id,kind,description)
       values ($1,$2,$3,$4,$5,$6) returning *`,
      [tripId, assignment.rows[0].id, driver.id, actor.userId, input.kind, input.description],
    );
    await client.query(
      "insert into app.trip_events (trip_id,actor_user_id,kind,details) values ($1,$2,'TRIP_EXCEPTION_REPORTED',$3)",
      [tripId, actor.userId, JSON.stringify({ exceptionId: created.rows[0].id, kind: input.kind })],
    );
    await client.query(
      "insert into app.outbox_events (kind,aggregate_id,payload) values ('TRIP_EXCEPTION_REPORTED',$1,$2)",
      [tripId, JSON.stringify({ exceptionId: created.rows[0].id, kind: input.kind })],
    );
    return created.rows[0];
  });
  response.status(201).json({ data: reported });
}));

router.get("/driver/trips/:tripId/exceptions", asyncRoute(async (request, response) => {
  const driver = await requireDriver((request as AuthedRequest).actor, false);
  const tripId = parse(uuid, request.params.tripId);
  const assignment = await pool.query(
    "select 1 from app.driver_assignments where trip_id=$1 and driver_id=$2 limit 1", [tripId, driver.id],
  );
  if (!assignment.rowCount) throw new ApiError(404, "NOT_FOUND", "Trip not found");
  const result = await pool.query("select * from app.trip_exceptions where trip_id=$1 order by created_at desc,id desc", [tripId]);
  response.json({ data: result.rows });
}));

router.get("/trips/:tripId/exceptions", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const tripId = parse(uuid, request.params.tripId);
  const trip = await pool.query("select owner_business_id from app.trips where id=$1", [tripId]);
  if (!trip.rows[0]) throw new ApiError(404, "NOT_FOUND", "Trip not found");
  await requireBusiness(actor, trip.rows[0].owner_business_id, "FLEET_OPERATOR");
  const result = await pool.query("select * from app.trip_exceptions where trip_id=$1 order by created_at desc,id desc", [tripId]);
  response.json({ data: result.rows });
}));

router.post("/trips/:tripId/exceptions/:exceptionId/resolve", optionallyIdempotent("RESOLVE_TRIP_EXCEPTION"), asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const tripId = parse(uuid, request.params.tripId);
  const exceptionId = parse(uuid, request.params.exceptionId);
  const input = parse(resolveTripExceptionSchema, request.body);
  const trip = await pool.query("select owner_business_id from app.trips where id=$1", [tripId]);
  if (!trip.rows[0]) throw new ApiError(404, "NOT_FOUND", "Trip not found");
  await requireBusiness(actor, trip.rows[0].owner_business_id, "FLEET_OPERATOR", true);
  const resolved = await transaction(async (client) => {
    const lockedTrip = await client.query("select status from app.trips where id=$1 for update", [tripId]);
    if (lockedTrip.rows[0]?.status !== "IN_PROGRESS") {
      throw new ApiError(409, "INVALID_TRIP_STATE", "Trip is not in progress");
    }
    const found = await client.query("select * from app.trip_exceptions where id=$1 and trip_id=$2 for update", [exceptionId, tripId]);
    const item = found.rows[0];
    if (!item || item.status !== "OPEN") throw new ApiError(409, "EXCEPTION_NOT_OPEN", "Open exception not found");
    if (["BREAKDOWN", "DRIVER_UNAVAILABLE"].includes(item.kind)) {
      const pendingApproval = await client.query(
        `select 1 from app.trip_change_approvals p
         join app.driver_assignments a on a.id=p.assignment_id
         where p.trip_id=$1 and p.status in ('PENDING','REJECTED')
           and a.status='ACKNOWLEDGED' limit 1`, [tripId],
      );
      if (pendingApproval.rowCount) throw new ApiError(409, "TRIP_CHANGE_APPROVAL_REQUIRED", "Affected businesses must approve the replacement first");
      const assignments = await client.query(
        `select a.id,a.driver_id,a.vehicle_id from app.driver_assignments a
         where a.trip_id=$1 and a.id in ($2::uuid,
           (select id from app.driver_assignments where trip_id=$1 and status='ACKNOWLEDGED'
            order by created_at desc limit 1))`, [tripId, item.assignment_id],
      );
      const original = assignments.rows.find((row) => row.id === item.assignment_id);
      const active = assignments.rows.find((row) => row.id !== item.assignment_id);
      if (!original || !active || (item.kind === "BREAKDOWN" && active.vehicle_id === original.vehicle_id)
        || (item.kind === "DRIVER_UNAVAILABLE" && active.driver_id === original.driver_id)) {
        throw new ApiError(409, "REPLACEMENT_REQUIRED", "A replacement assignment must be acknowledged first");
      }
    }
    const updated = await client.query(
      `update app.trip_exceptions set status='RESOLVED',resolution_note=$2,
       resolved_by_auth_user_id=$3,resolved_at=now() where id=$1 returning *`,
      [exceptionId, input.note, actor.userId],
    );
    await client.query(
      "insert into app.trip_events (trip_id,actor_user_id,kind,details) values ($1,$2,'TRIP_EXCEPTION_RESOLVED',$3)",
      [tripId, actor.userId, JSON.stringify({ exceptionId, kind: item.kind })],
    );
    await client.query(
      "insert into app.outbox_events (kind,aggregate_id,payload) values ('TRIP_EXCEPTION_RESOLVED',$1,$2)",
      [tripId, JSON.stringify({ exceptionId, kind: item.kind })],
    );
    return updated.rows[0];
  });
  response.json({ data: resolved });
}));

export default router;
