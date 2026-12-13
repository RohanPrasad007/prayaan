import { Router } from "express";
import { z } from "zod";
import { pool, transaction } from "../db.js";
import { ApiError, type AuthedRequest, asyncRoute, parse, requireBusiness } from "../http.js";
import { requireDriver } from "./fleet.js";
import { driverLocationBatchSchema } from "./location-schema.js";

const router = Router();
const uuid = z.uuid();

router.post("/driver/trips/:tripId/location/batch", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const driver = await requireDriver(actor);
  const tripId = parse(uuid, request.params.tripId);
  const input = parse(driverLocationBatchSchema, request.body);
  if (new Set(input.events.map((event) => event.clientEventId)).size !== input.events.length) {
    throw new ApiError(400, "DUPLICATE_EVENT_ID", "Each location event needs a unique clientEventId");
  }
  const result = await transaction(async (client) => {
    const assignment = await client.query(
      `select a.acknowledged_at,t.status,
         (select min(e.created_at) from app.trip_events e
          where e.trip_id=t.id and e.kind='DELIVERY_SUBMITTED') as delivery_submitted_at
       from app.driver_assignments a join app.trips t on t.id=a.trip_id
       where a.trip_id=$1 and a.driver_id=$2 and a.status in ('ACKNOWLEDGED','COMPLETED')
         and t.status in ('IN_PROGRESS','DELIVERY_PENDING_CONFIRMATION','DELIVERED')
       order by a.created_at desc limit 1`, [tripId, driver.id],
    );
    if (!assignment.rows[0]) throw new ApiError(403, "TRIP_ACCESS_DENIED", "Assigned trip required");
    let inserted = 0;
    for (const event of input.events) {
      const latitude = Number(event.latitude.toFixed(6));
      const longitude = Number(event.longitude.toFixed(6));
      const accuracyM = Number(event.accuracyM.toFixed(2));
      const samePosition = (row: Record<string, unknown> | undefined) =>
        !!row && row.trip_id === tripId && Number(row.latitude) === latitude
          && Number(row.longitude) === longitude && Number(row.accuracy_m) === accuracyM
          && new Date(row.captured_at as string).getTime() === Date.parse(event.capturedAt);
      const prior = await client.query(
        `select trip_id,latitude,longitude,accuracy_m,captured_at
         from app.driver_location_pings where driver_id=$1 and client_event_id=$2`,
        [driver.id, event.clientEventId],
      );
      if (prior.rows[0]) {
        if (!samePosition(prior.rows[0]))
          throw new ApiError(409, "LOCATION_EVENT_CONFLICT", "clientEventId was used for a different position");
        continue;
      }
      const age = Date.now() - Date.parse(event.capturedAt);
      if (age < -120_000 || age > 86_400_000)
        throw new ApiError(400, "LOCATION_TIME_WINDOW", "New location must be captured within the last 24 hours");
      if (new Date(event.capturedAt) < new Date(assignment.rows[0].acknowledged_at)) {
        throw new ApiError(400, "LOCATION_BEFORE_ASSIGNMENT", "Location predates the assignment");
      }
      if (assignment.rows[0].status !== "IN_PROGRESS" &&
        (!assignment.rows[0].delivery_submitted_at ||
          new Date(event.capturedAt) > new Date(assignment.rows[0].delivery_submitted_at))) {
        throw new ApiError(409, "LOCATION_AFTER_DELIVERY", "Location was captured after delivery submission");
      }
      const created = await client.query(
        `insert into app.driver_location_pings
           (trip_id,driver_id,client_event_id,latitude,longitude,accuracy_m,captured_at,expires_at)
         values ($1,$2,$3,$4,$5,$6,$7,$7::timestamptz+interval '168 hours')
         on conflict (driver_id,client_event_id) do nothing returning id`,
        [tripId, driver.id, event.clientEventId, latitude, longitude,
          accuracyM, event.capturedAt],
      );
      if (created.rowCount) { inserted += 1; continue; }
      const existing = await client.query(
        `select trip_id,latitude,longitude,accuracy_m,captured_at
         from app.driver_location_pings where driver_id=$1 and client_event_id=$2`,
        [driver.id, event.clientEventId],
      );
      if (!samePosition(existing.rows[0])) {
        throw new ApiError(409, "LOCATION_EVENT_CONFLICT", "clientEventId was used for a different position");
      }
    }
    return { acceptedCount: input.events.length, insertedCount: inserted,
      replayedCount: input.events.length - inserted };
  });
  response.status(201).json({ data: result });
}));

async function latestLocation(tripId: string) {
  const result = await pool.query(
    `select id,trip_id,driver_id,latitude,longitude,accuracy_m,captured_at,received_at
     from app.driver_location_pings where trip_id=$1 and expires_at>now()
     order by captured_at desc,id desc limit 1`, [tripId],
  );
  const latest = result.rows[0] ?? null;
  return { tripId, latest, stale: !latest || Date.now() - new Date(latest.captured_at).getTime() > 300_000,
    retentionDays: 7 };
}

router.get("/driver/trips/:tripId/location", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const driver = await requireDriver(actor, false);
  const tripId = parse(uuid, request.params.tripId);
  const assignment = await pool.query(
    "select 1 from app.driver_assignments where trip_id=$1 and driver_id=$2 limit 1",
    [tripId, driver.id],
  );
  if (!assignment.rowCount) throw new ApiError(404, "NOT_FOUND", "Trip not found");
  response.setHeader("Cache-Control", "no-store");
  response.json({ data: await latestLocation(tripId) });
}));

router.get("/trips/:tripId/location", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const tripId = parse(uuid, request.params.tripId);
  const trip = await pool.query("select owner_business_id from app.trips where id=$1", [tripId]);
  if (!trip.rows[0]) throw new ApiError(404, "NOT_FOUND", "Trip not found");
  await requireBusiness(actor, trip.rows[0].owner_business_id, "FLEET_OPERATOR");
  response.setHeader("Cache-Control", "no-store");
  response.json({ data: await latestLocation(tripId) });
}));

export default router;
