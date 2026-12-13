import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import express from "express";
import sharp from "sharp";
import { afterAll, expect, it } from "vitest";
import { actorContext, adminPool, authPool, pool } from "./db.js";
import { type AuthedRequest, errorHandler } from "./http.js";
import { claimListingImage, publishListingImage, registerListingImageDerivative,
  reserveListingImage } from "./listing-image-lifecycle.js";
import { expireListingImageIntents, processListingDerivativeCleanupOne,
  processListingImageCleanupOne } from "./listing-image-cleanup.js";
import listingMedia from "./routes/listing-media.js";
import { storage } from "./storage.js";

const runId = randomUUID();
const userId = randomUUID();
const businessId = randomUUID();
const lotId = randomUUID();
const storedPaths: string[] = [];

afterAll(async () => {
  if (storedPaths.length) {
    const removed = await storage().remove(storedPaths);
    if (removed.error) throw removed.error;
  }
  await adminPool.query("delete from app.listing_image_derivatives where image_id in (select id from app.listing_images where lot_id=$1)", [lotId]);
  await adminPool.query("delete from app.listing_images where lot_id=$1", [lotId]);
  await adminPool.query("delete from app.product_lots where id=$1", [lotId]);
  await adminPool.query("delete from app.business_memberships where business_id=$1", [businessId]);
  await adminPool.query("delete from app.business_capabilities where business_id=$1", [businessId]);
  await adminPool.query("delete from app.businesses where id=$1", [businessId]);
  await adminPool.query('delete from better_auth."user" where id=$1', [userId]);
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
}, 30_000);

it("caps concurrent image reservations and keeps stale conversions from publishing", async () => {
  await adminPool.query('insert into better_auth."user"(id,name,email) values ($1,$2,$3)',
    [userId, "Image lease smoke", `image-${runId}@example.invalid`]);
  await adminPool.query(
    `insert into app.businesses(id,public_ref,name,kind,created_by)
     values ($1,$2,'Image lease smoke','VENDOR',$3)`, [businessId, `IMG-${runId}`, userId]);
  await adminPool.query(
    "insert into app.business_memberships(business_id,auth_user_id,role) values ($1,$2,'OWNER')",
    [businessId, userId]);
  await adminPool.query(
    "insert into app.business_capabilities(business_id,capability) values ($1,'SELLER')", [businessId]);
  await adminPool.query(
    `insert into app.product_lots(id,public_ref,seller_business_id,title,unit_code,
       asking_price_minor,available_qty,minimum_order_qty)
     values ($1,$2,$3,'Image lease smoke','KG',10000,100,1)`, [lotId, `LOT-IMG-${runId}`, businessId]);

  await actorContext.run(userId, async () => {
    const attempts = await Promise.allSettled(Array.from({ length: 12 }, (_, index) =>
      reserveListingImage(lotId, `listing-images/${lotId}/${runId}-${index}.png`, "image/png", 1000)));
    const accepted = attempts.filter((item): item is PromiseFulfilledResult<{ id: string; expires_at: Date }> =>
      item.status === "fulfilled").map((item) => item.value);
    const refused = attempts.filter((item) => item.status === "rejected");
    expect(accepted).toHaveLength(10);
    expect(refused).toHaveLength(2);
    expect(refused.every((item) => item.reason?.code === "IMAGE_LIMIT")).toBe(true);

    await adminPool.query("update app.listing_images set expires_at=now()-interval '1 minute' where id=$1", [accepted[0]!.id]);
    const replacement = await reserveListingImage(lotId,
      `listing-images/${lotId}/${runId}-replacement.png`, "image/png", 1000);
    expect(replacement.id).toBeTruthy();
    const counts = await adminPool.query(
      `select status,count(*)::int as count from app.listing_images where lot_id=$1 group by status`, [lotId]);
    expect(counts.rows.find((row) => row.status === "REJECTED")?.count).toBe(1);
    expect(counts.rows.find((row) => row.status === "PENDING")?.count).toBe(10);

    const imageId = accepted[1]!.id;
    const firstLease = randomUUID(), secondLease = randomUUID();
    expect(await claimListingImage(lotId, imageId, firstLease)).toBe(true);
    await registerListingImageDerivative(imageId, firstLease, `listing-images/${lotId}/stale.webp`);
    expect(await claimListingImage(lotId, imageId, secondLease)).toBe(false);
    await adminPool.query(
      "update app.listing_images set processing_started_at=now()-interval '6 minutes' where id=$1", [imageId]);
    expect(await claimListingImage(lotId, imageId, secondLease)).toBe(true);
    await registerListingImageDerivative(imageId, secondLease, `listing-images/${lotId}/current.webp`);
    expect(await publishListingImage(imageId, firstLease, `listing-images/${lotId}/stale.webp`, 100, 100)).toBeNull();
    await adminPool.query(
      `update app.listing_image_derivatives set cleanup_lease_id=$2,cleanup_locked_at=now()
       where path=$1`, [`listing-images/${lotId}/current.webp`, randomUUID()],
    );
    expect(await publishListingImage(imageId, secondLease, `listing-images/${lotId}/current.webp`, 100, 100)).toBeNull();
    await adminPool.query(
      `update app.listing_image_derivatives set cleanup_lease_id=null,cleanup_locked_at=null
       where path=$1`, [`listing-images/${lotId}/current.webp`],
    );
    expect(await publishListingImage(imageId, secondLease, `listing-images/${lotId}/current.webp`, 100, 100))
      .toMatchObject({ id: imageId, status: "READY", width: 100, height: 100 });
  });
}, 60_000);

it("uploads and completes a private listing image through the seller API", async () => {
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => actorContext.run(userId, () => {
    (request as AuthedRequest).actor = { userId, sessionId: randomUUID(), sessionCreatedAt: new Date() };
    next();
  }));
  app.use("/api/v1", listingMedia);
  app.use(errorHandler);
  const server = app.listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const pending = await adminPool.query<{ id: string }>(
      "select id from app.listing_images where lot_id=$1 and status='PENDING' limit 1", [lotId]);
    await adminPool.query("update app.listing_images set expires_at=now()-interval '1 minute' where id=$1", [pending.rows[0]!.id]);
    const png = await sharp({ create: { width: 24, height: 24, channels: 3,
      background: "#ad701e" } }).png().toBuffer();
    const intent = await fetch(`${base}/api/v1/lots/${lotId}/images/upload-intents`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ mimeType: "image/png", sizeBytes: png.length }),
    });
    expect(intent.status).toBe(201);
    const payload = await intent.json() as { data: { imageId: string; path: string; token: string;
      expiresAt: string } };
    expect(Date.parse(payload.data.expiresAt)).toBeGreaterThan(Date.now());
    storedPaths.push(payload.data.path);
    const uploaded = await storage().uploadToSignedUrl(payload.data.path, payload.data.token, png,
      { contentType: "image/png" });
    expect(uploaded.error).toBeNull();

    const completeUrl = `${base}/api/v1/lots/${lotId}/images/${payload.data.imageId}/complete`;
    const completed = await fetch(completeUrl, { method: "POST" });
    expect(completed.status).toBe(200);
    expect((await completed.json() as { data: { status: string; width: number; height: number } }).data)
      .toMatchObject({ status: "READY", width: 24, height: 24 });
    const image = await adminPool.query<{ display_path: string }>(
      "select display_path from app.listing_images where id=$1", [payload.data.imageId]);
    storedPaths.push(image.rows[0]!.display_path);
    const retained = await adminPool.query<{ retained_at: Date | null }>(
      "select retained_at from app.listing_image_derivatives where path=$1", [image.rows[0]!.display_path]);
    expect(retained.rows[0]?.retained_at).not.toBeNull();
    await adminPool.query(
      "update app.listing_image_derivatives set retained_at=null,created_at=now()-interval '16 minutes' where path=$1",
      [image.rows[0]!.display_path],
    );
    expect(await processListingDerivativeCleanupOne()).toBe("retained");
    expect((await storage().download(image.rows[0]!.display_path)).error).toBeNull();
    const repeated = await fetch(completeUrl, { method: "POST" });
    expect(repeated.status).toBe(200);
    expect((await repeated.json() as { data: { status: string } }).data.status).toBe("READY");
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}, 90_000);

it("removes an abandoned normalized derivative from private Storage", async () => {
  const path = `listing-images/${lotId}/${runId}-orphan.webp`;
  const image = await adminPool.query<{ id: string }>(
    "select id from app.listing_images where lot_id=$1 and status='READY' limit 1", [lotId]);
  try {
    const bytes = await sharp({ create: { width: 8, height: 8, channels: 3,
      background: "#ad701e" } }).webp().toBuffer();
    expect((await storage().upload(path, bytes, { contentType: "image/webp" })).error).toBeNull();
    await adminPool.query(
      `insert into app.listing_image_derivatives(path,image_id,lease_id,created_at)
       values($1,$2,$3,now()-interval '16 minutes')`, [path, image.rows[0]!.id, randomUUID()],
    );
    expect(await processListingDerivativeCleanupOne()).toBe("cleaned");
    const cleaned = await adminPool.query<{ cleaned_at: Date | null; cleanup_attempts: number }>(
      "select cleaned_at,cleanup_attempts from app.listing_image_derivatives where path=$1", [path]);
    expect(cleaned.rows[0]).toMatchObject({ cleanup_attempts: 1 });
    expect(cleaned.rows[0]?.cleaned_at).not.toBeNull();
    expect((await storage().download(path)).error).not.toBeNull();
  } finally {
    const removed = await storage().remove([path]);
    if (removed.error) throw removed.error;
  }
}, 60_000);

it("expires an abandoned upload and removes its original after the signed URL lifetime", async () => {
  const path = `listing-images/${lotId}/${runId}-cleanup.png`;
  const png = await sharp({ create: { width: 8, height: 8, channels: 3,
    background: "#ad701e" } }).png().toBuffer();
  try {
    const uploaded = await storage().upload(path, png, { contentType: "image/png" });
    expect(uploaded.error).toBeNull();
    const inserted = await adminPool.query<{ id: string }>(
      `insert into app.listing_images(lot_id,original_path,mime_type,max_bytes,created_at,expires_at)
       values($1,$2,'image/png',$3,now()-interval '4 hours',now()-interval '2 hours') returning id`,
      [lotId, path, png.length],
    );
    expect(await expireListingImageIntents()).toBeGreaterThan(0);
    expect(await processListingImageCleanupOne()).toBe("cleaned");
    const cleaned = await adminPool.query<{ status: string; storage_cleaned_at: Date | null;
      storage_cleanup_attempts: number }>(
      "select status,storage_cleaned_at,storage_cleanup_attempts from app.listing_images where id=$1",
      [inserted.rows[0]!.id],
    );
    expect(cleaned.rows[0]).toMatchObject({ status: "REJECTED", storage_cleanup_attempts: 1 });
    expect(cleaned.rows[0]?.storage_cleaned_at).not.toBeNull();
    const missing = await storage().download(path);
    expect(missing.error).not.toBeNull();
  } finally {
    const removed = await storage().remove([path]);
    if (removed.error) throw removed.error;
  }
}, 60_000);
