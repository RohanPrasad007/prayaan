import { Router } from "express";
import { z } from "zod";
import { pool, transaction } from "../db.js";
import { ApiError, type AuthedRequest, asyncRoute, parse } from "../http.js";
import { incidentUpdateSchema } from "./incident-schema.js";

const router = Router();
const uuid = z.uuid();

async function permitted(tripId: string, userId: string): Promise<boolean> {
  const result = await pool.query(
    `select 1 from app.trips t where t.id=$1 and (
       exists (select 1 from app.business_memberships m where m.business_id=t.owner_business_id
         and m.auth_user_id=$2 and m.status='ACTIVE')
       or exists (select 1 from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id
         join app.orders o on o.id=c.order_id join app.business_memberships m
         on m.business_id in (c.seller_business_id,o.buyer_business_id)
         where tc.trip_id=t.id and m.auth_user_id=$2 and m.status='ACTIVE')
       or exists (select 1 from app.driver_assignments a join app.drivers d on d.id=a.driver_id
         where a.trip_id=t.id and d.auth_user_id=$2)
     )`, [tripId, userId],
  );
  return Boolean(result.rowCount);
}

router.get("/trips/:tripId/incidents", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const tripId = parse(uuid, request.params.tripId);
  if (!await permitted(tripId, actor.userId)) throw new ApiError(404, "NOT_FOUND", "Trip not found");
  const result = await pool.query(
    `select i.id,i.trip_id,i.reported_by,i.category,i.description,i.status,i.created_at,i.response_due_at,
       coalesce((select array_agg(ie.evidence_id order by ie.created_at,ie.evidence_id)
         from app.incident_evidence ie where ie.incident_id=i.id),'{}'::uuid[]) as evidence_ids
     from app.incidents i where i.trip_id=$1 order by i.created_at desc,i.id desc limit 100`, [tripId],
  );
  response.json({ data: result.rows });
}));

router.get("/incidents/:incidentId", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const id = parse(uuid, request.params.incidentId);
  const result = await pool.query("select * from app.incidents where id=$1", [id]);
  const incident = result.rows[0];
  if (!incident || !await permitted(incident.trip_id, actor.userId)) throw new ApiError(404, "NOT_FOUND", "Incident not found");
  const updates = await pool.query(
    `select id,actor_user_id,message,created_at from app.incident_updates
     where incident_id=$1 order by created_at,id limit 200`, [id],
  );
  const evidence = await pool.query(
    `select evidence_id from app.incident_evidence where incident_id=$1 order by created_at,evidence_id`, [id],
  );
  response.json({ data: { ...incident, evidence_ids: evidence.rows.map((row) => row.evidence_id), updates: updates.rows } });
}));

router.post("/incidents/:incidentId/updates", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const id = parse(uuid, request.params.incidentId);
  const input = parse(incidentUpdateSchema, request.body);
  const lookup = await pool.query("select trip_id from app.incidents where id=$1", [id]);
  if (!lookup.rows[0] || !await permitted(lookup.rows[0].trip_id, actor.userId)) {
    throw new ApiError(404, "NOT_FOUND", "Incident not found");
  }
  const update = await transaction(async (client) => {
    const incident = await client.query("select status from app.incidents where id=$1 for update", [id]);
    if (!incident.rows[0] || incident.rows[0].status === "RESOLVED") {
      throw new ApiError(409, "INCIDENT_CLOSED", "Open incident required");
    }
    const result = await client.query(
      "insert into app.incident_updates (incident_id,actor_user_id,message) values ($1,$2,$3) returning *",
      [id, actor.userId, input.message],
    );
    await client.query("update app.incidents set status='RESPONDED' where id=$1 and status='OPEN'", [id]);
    return result.rows[0];
  });
  response.status(201).json({ data: update });
}));

export default router;
