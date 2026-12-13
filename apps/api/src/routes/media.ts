import { Router } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { pool } from "../db.js";
import { ApiError, type AuthedRequest, asyncRoute, parse } from "../http.js";
import { storage } from "../storage.js";
import { requireDriver } from "./fleet.js";
import { driverMediaUploadIntentSchema } from "./driver-media-schema.js";

const router = Router();
const uuid = z.uuid();
const mediaTypes = { "image/jpeg": "jpg", "image/png": "png" } as const;

router.post("/driver/trips/:tripId/media-upload-intents", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const driver = await requireDriver(actor);
  const tripId = parse(uuid, request.params.tripId);
  const input = parse(driverMediaUploadIntentSchema, request.body);
  const assigned = await pool.query(
    `select 1 from app.driver_assignments a join app.trips t on t.id=a.trip_id
     where a.trip_id=$1 and a.driver_id=$2 and a.status='ACKNOWLEDGED'
       and t.status in ('ACKNOWLEDGED','IN_PROGRESS')`, [tripId, driver.id],
  );
  if (!assigned.rowCount) throw new ApiError(403, "TRIP_ACCESS_DENIED", "Active assignment required");
  const path = `${tripId}/${driver.id}/${crypto.randomUUID()}.${mediaTypes[input.mimeType]}`;
  const signed = await storage().createSignedUploadUrl(path);
  if (signed.error || !signed.data) throw new ApiError(503, "STORAGE_UNAVAILABLE", "Could not create upload URL");
  const result = await pool.query(
    "insert into app.media_assets (trip_id,driver_id,storage_path,mime_type,max_bytes) values ($1,$2,$3,$4,$5) returning id",
    [tripId, driver.id, path, input.mimeType, input.sizeBytes],
  );
  response.status(201).json({ data: { mediaAssetId: result.rows[0].id, path, signedUrl: signed.data.signedUrl, token: signed.data.token, bucket: config.STORAGE_BUCKET } });
}));

router.post("/driver/media/:mediaAssetId/complete", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const driver = await requireDriver(actor);
  const id = parse(uuid, request.params.mediaAssetId);
  const asset = await pool.query("select * from app.media_assets where id=$1 and driver_id=$2", [id, driver.id]);
  if (!asset.rows[0]) throw new ApiError(404, "MEDIA_NOT_FOUND", "Upload not found");
  if (asset.rows[0].status === "READY") {
    response.json({ data: { id, trip_id: asset.rows[0].trip_id, status: "READY", verified_at: asset.rows[0].verified_at } });
    return;
  }
  if (asset.rows[0].status !== "PENDING") throw new ApiError(404, "MEDIA_NOT_FOUND", "Pending upload not found");
  // A signed PUT can finish just before the metadata endpoint can read the
  // object. Retry only the not-found response for a short bounded window.
  let info = await storage().info(asset.rows[0].storage_path);
  for (const delay of [250, 500, 1000, 2000] as const) {
    // The Storage SDK exposes statusCode as a string.
    if (info.data || String(info.error?.statusCode) !== "404") break;
    await new Promise((resolve) => setTimeout(resolve, delay));
    info = await storage().info(asset.rows[0].storage_path);
  }
  if (info.error || !info.data) {
    if (String(info.error?.statusCode) === "404") throw new ApiError(409, "UPLOAD_INCOMPLETE", "Uploaded object was not found; retry completion shortly");
    throw new ApiError(503, "STORAGE_UNAVAILABLE", "Could not verify uploaded object");
  }
  if (typeof info.data.size !== "number" || info.data.size <= 0 || info.data.size > asset.rows[0].max_bytes || info.data.contentType !== asset.rows[0].mime_type) {
    await pool.query("update app.media_assets set status='REJECTED' where id=$1", [id]);
    throw new ApiError(400, "INVALID_MEDIA", "Uploaded object type or size differs from intent");
  }
  const updated = await pool.query("update app.media_assets set status='READY',verified_at=now() where id=$1 and status='PENDING' returning id,trip_id,status,verified_at", [id]);
  if (updated.rows[0]) {
    response.json({ data: updated.rows[0] });
    return;
  }
  // Another completion request may have marked the same verified upload READY.
  const current = await pool.query("select id,trip_id,status,verified_at from app.media_assets where id=$1 and driver_id=$2", [id, driver.id]);
  if (current.rows[0]?.status !== "READY") throw new ApiError(409, "UPLOAD_INCOMPLETE", "Upload state changed; retry completion");
  response.json({ data: current.rows[0] });
}));

router.get("/media/:mediaAssetId/download-url", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const id = parse(uuid, request.params.mediaAssetId);
  const asset = await pool.query("select m.*,t.owner_business_id from app.media_assets m join app.trips t on t.id=m.trip_id where m.id=$1 and m.status='READY'", [id]);
  if (!asset.rows[0]) throw new ApiError(404, "MEDIA_NOT_FOUND", "Media not found");
  const authorized = await pool.query(
    `select 1 from app.business_memberships where business_id=$1 and auth_user_id=$2 and status='ACTIVE'
     union all
     select 1 from app.drivers d join app.driver_sessions s on s.driver_id=d.id and s.active and s.revoked_at is null
     where d.id=$3 and d.auth_user_id=$2 and s.auth_session_id=$4 limit 1`,
    [asset.rows[0].owner_business_id, actor.userId, asset.rows[0].driver_id, actor.sessionId],
  );
  if (!authorized.rowCount) throw new ApiError(403, "MEDIA_ACCESS_DENIED", "Media access denied");
  const signed = await storage().createSignedUrl(asset.rows[0].storage_path, 60);
  if (signed.error || !signed.data) throw new ApiError(503, "STORAGE_UNAVAILABLE", "Could not create download URL");
  response.json({ data: { signedUrl: signed.data.signedUrl, expiresInSeconds: 60 } });
}));

export default router;
