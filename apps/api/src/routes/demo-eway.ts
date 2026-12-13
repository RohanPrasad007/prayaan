import { Router } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { pool, transaction } from "../db.js";
import { ApiError, type AuthedRequest, asyncRoute, parse, requireBusiness } from "../http.js";
import { idempotent } from "../idempotency.js";
import { requireDriver } from "./fleet.js";

const router = Router();
const uuid = z.uuid();
const pincode = z.string().regex(/^\d{6}$/);
const vehicleNumber = z.string().trim().min(5).max(20).transform((value) => value.toUpperCase());

function requireDemoMode(): void {
  if (config.EWAY_BILL_MODE !== "simulated") {
    throw new ApiError(404, "NOT_FOUND", "Demo e-way bill workflow unavailable");
  }
}

function display(row: Record<string, unknown>) {
  return { id: row.id, consignmentId: row.consignment_id, tripId: row.trip_id,
    ewayBillNumber: null, demoReference: row.demo_reference, generatedDate: row.generated_at,
    validUpto: row.valid_until,
    status: row.status === "SIMULATED" && new Date(String(row.valid_until)) <= new Date()
      ? "EXPIRED_DEMO" : row.status,
    originPincode: row.origin_pincode,
    destinationPincode: row.destination_pincode, vehicleNumber: row.vehicle_number,
    hsnCode: row.hsn_code, qrCodeUrl: null, documentDownloadUrl: null,
    official: false, simulated: true,
    notice: "Simulation only. This is not an e-way bill and is invalid for transport inspection." };
}

router.post("/consignments/:consignmentId/eway-bill/demo", idempotent("CREATE_DEMO_EWAY_BILL"), asyncRoute(async (request, response) => {
  requireDemoMode();
  const actor = (request as AuthedRequest).actor;
  const consignmentId = parse(uuid, request.params.consignmentId);
  const input = parse(z.object({ tripId: uuid.optional(), originPincode: pincode,
    destinationPincode: pincode, hsnCode: z.string().regex(/^\d{4,8}$/).optional(),
    vehicleNumber: vehicleNumber.optional() }), request.body);
  const lookup = await pool.query(
    `select c.status,c.seller_business_id,o.buyer_business_id from app.consignments c
     join app.orders o on o.id=c.order_id where c.id=$1`, [consignmentId],
  );
  const cargo = lookup.rows[0];
  if (!cargo) throw new ApiError(404, "NOT_FOUND", "Consignment not found");
  const member = await pool.query(
    `select 1 from app.business_memberships where auth_user_id=$1 and status='ACTIVE'
     and business_id in ($2,$3)`, [actor.userId, cargo.seller_business_id, cargo.buyer_business_id],
  );
  if (!member.rowCount) throw new ApiError(403, "FORBIDDEN", "Buyer or seller membership required");
  if (cargo.status === "CANCELLED") throw new ApiError(409, "INVALID_CONSIGNMENT_STATE", "Cancelled consignment cannot have a demo record");
  const created = await transaction(async (client) => {
    await client.query("select id from app.consignments where id=$1 for update", [consignmentId]);
    if (input.tripId) {
      const linked = await client.query(
        `select 1 from app.trip_consignments where trip_id=$1 and consignment_id=$2`,
        [input.tripId, consignmentId],
      );
      if (!linked.rowCount) throw new ApiError(400, "TRIP_MISMATCH", "Trip does not contain this consignment");
    }
    const existing = await client.query("select 1 from app.demo_eway_bills where consignment_id=$1", [consignmentId]);
    if (existing.rowCount) throw new ApiError(409, "DEMO_EWAY_EXISTS", "Demo record already exists");
    const result = await client.query(
      `insert into app.demo_eway_bills (consignment_id,trip_id,demo_reference,origin_pincode,
       destination_pincode,vehicle_number,hsn_code,valid_until,created_by_auth_user_id)
       values ($1,$2,$3,$4,$5,$6,$7,now()+interval '48 hours',$8) returning *`,
      [consignmentId, input.tripId ?? null, `DEMO-EWB-${crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`,
        input.originPincode, input.destinationPincode, input.vehicleNumber ?? null,
        input.hsnCode ?? null, actor.userId],
    );
    return result.rows[0];
  });
  response.status(201).json({ data: display(created) });
}));

router.get("/consignments/:consignmentId/eway-bill", asyncRoute(async (request, response) => {
  requireDemoMode();
  const actor = (request as AuthedRequest).actor;
  const driver = await pool.query("select id from app.drivers where auth_user_id=$1", [actor.userId]);
  if (driver.rowCount) await requireDriver(actor, false);
  const consignmentId = parse(uuid, request.params.consignmentId);
  const result = await pool.query("select * from app.demo_eway_bills where consignment_id=$1", [consignmentId]);
  if (!result.rows[0]) throw new ApiError(404, "EWAY_BILL_UNAVAILABLE", "No e-way bill record is available");
  response.json({ data: display(result.rows[0]) });
}));

router.get("/driver/trips/:tripId/eway-bills", asyncRoute(async (request, response) => {
  requireDemoMode();
  const actor = (request as AuthedRequest).actor;
  const driver = await requireDriver(actor, false);
  const tripId = parse(uuid, request.params.tripId);
  const assignment = await pool.query(
    `select 1 from app.driver_assignments where trip_id=$1 and driver_id=$2
     and status in ('PENDING_ACK','ACKNOWLEDGED','COMPLETED')`, [tripId, driver.id],
  );
  if (!assignment.rowCount) throw new ApiError(403, "TRIP_ACCESS_DENIED", "Assignment required");
  const result = await pool.query(
    `select b.* from app.demo_eway_bills b join app.trip_consignments tc on tc.consignment_id=b.consignment_id
     where tc.trip_id=$1 order by b.generated_at,b.id`, [tripId],
  );
  response.json({ data: result.rows.map(display) });
}));

router.post("/trips/:tripId/eway-bill/update-vehicle", idempotent("UPDATE_DEMO_EWAY_VEHICLE"), asyncRoute(async (request, response) => {
  requireDemoMode();
  const actor = (request as AuthedRequest).actor;
  const tripId = parse(uuid, request.params.tripId);
  const input = parse(z.object({ demoReference: z.string().regex(/^DEMO-EWB-[A-Z0-9]+$/),
    vehicleNumber, reasonCode: z.enum(["BREAKDOWN", "TRANSSHIPMENT"]),
    reasonRemark: z.string().trim().min(5).max(500) }), request.body);
  const trip = await pool.query("select owner_business_id,status from app.trips where id=$1", [tripId]);
  if (!trip.rows[0]) throw new ApiError(404, "NOT_FOUND", "Trip not found");
  const fleet = await pool.query(
    `select 1 from app.business_memberships where business_id=$1 and auth_user_id=$2 and status='ACTIVE'`,
    [trip.rows[0].owner_business_id, actor.userId],
  );
  if (fleet.rowCount) await requireBusiness(actor, trip.rows[0].owner_business_id, "FLEET_OPERATOR");
  else {
    const driver = await requireDriver(actor, false);
    const assigned = await pool.query(
      `select 1 from app.driver_assignments where trip_id=$1 and driver_id=$2 and status='ACKNOWLEDGED'`,
      [tripId, driver.id],
    );
    if (!assigned.rowCount) throw new ApiError(403, "TRIP_ACCESS_DENIED", "Assigned driver required");
  }
  if (["DELIVERED", "CANCELLED"].includes(trip.rows[0].status)) throw new ApiError(409, "INVALID_TRIP_STATE", "Trip is closed");
  const updated = await transaction(async (client) => {
    const bill = await client.query(
      `select b.* from app.demo_eway_bills b join app.trip_consignments tc on tc.consignment_id=b.consignment_id
       where b.demo_reference=$1 and tc.trip_id=$2 for update of b`, [input.demoReference, tripId],
    );
    const current = bill.rows[0];
    if (!current) throw new ApiError(404, "EWAY_BILL_UNAVAILABLE", "Demo record not found for trip");
    if (current.status !== "SIMULATED" || new Date(current.valid_until) <= new Date()) {
      throw new ApiError(409, "DEMO_EWAY_EXPIRED", "Demo record is no longer active");
    }
    const vehicle = await client.query(
      `select 1 from app.vehicles where owner_business_id=$1
       and registration_number=$2 and status<>'SUSPENDED'`,
      [trip.rows[0].owner_business_id, input.vehicleNumber],
    );
    if (!vehicle.rowCount) throw new ApiError(409, "VEHICLE_NOT_IN_FLEET", "Replacement vehicle must be in the fleet roster");
    const changed = await client.query(
      `update app.demo_eway_bills set vehicle_number=$2,updated_at=now() where id=$1 returning *`,
      [current.id, input.vehicleNumber],
    );
    await client.query(
      `insert into app.demo_eway_vehicle_events (demo_eway_bill_id,previous_vehicle_number,vehicle_number,
       reason_code,reason_remark,actor_user_id) values ($1,$2,$3,$4,$5,$6)`,
      [current.id, current.vehicle_number, input.vehicleNumber, input.reasonCode, input.reasonRemark, actor.userId],
    );
    return changed.rows[0];
  });
  response.json({ data: { ...display(updated), updatedVehicleNumber: updated.vehicle_number,
    updatedAt: updated.updated_at } });
}));

export default router;
