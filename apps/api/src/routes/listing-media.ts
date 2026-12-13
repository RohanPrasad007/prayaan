import { Router } from "express";
import sharp, { type Metadata } from "sharp";
import { z } from "zod";
import { config } from "../config.js";
import { pool } from "../db.js";
import { ApiError, type AuthedRequest, asyncRoute, parse, requireBusiness } from "../http.js";
import { claimListingImage, markListingImageDerivativeCleaned, publishListingImage,
  registerListingImageDerivative, releaseListingImage, reserveListingImage } from "../listing-image-lifecycle.js";
import { storage } from "../storage.js";

const router = Router();
const uuid = z.uuid();
const extension = { "image/jpeg": "jpg", "image/png": "png" } as const;

router.post("/lots/:lotId/images/upload-intents", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const lotId = parse(uuid, request.params.lotId);
  const input = parse(z.object({ mimeType: z.enum(["image/jpeg", "image/png"]),
    sizeBytes: z.number().int().min(1).max(6_000_000) }), request.body);
  const lot = await pool.query("select seller_business_id,status from app.product_lots where id=$1", [lotId]);
  if (!lot.rows[0]) throw new ApiError(404, "NOT_FOUND", "Listing not found");
  await requireBusiness(actor, lot.rows[0].seller_business_id, "SELLER");
  // Storage tokens last two hours; advertise a slightly earlier deadline so
  // clock skew and the signing request cannot outlive the reported intent.
  const expiresAt = new Date(Date.now() + 119 * 60_000);
  const path = `listing-images/${lotId}/${crypto.randomUUID()}.${extension[input.mimeType]}`;
  const signed = await storage().createSignedUploadUrl(path);
  if (signed.error || !signed.data) throw new ApiError(503, "STORAGE_UNAVAILABLE", "Could not create upload URL");
  const image = await reserveListingImage(lotId, path, input.mimeType, input.sizeBytes, expiresAt);
  response.status(201).json({ data: { imageId: image.id, bucket: config.STORAGE_BUCKET,
    path, signedUrl: signed.data.signedUrl, token: signed.data.token, expiresAt: image.expires_at } });
}));

router.post("/lots/:lotId/images/:imageId/complete", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const lotId = parse(uuid, request.params.lotId);
  const imageId = parse(uuid, request.params.imageId);
  const found = await pool.query(
    `select i.*,l.seller_business_id from app.listing_images i
     join app.product_lots l on l.id=i.lot_id where i.id=$1 and i.lot_id=$2`, [imageId, lotId],
  );
  const row = found.rows[0];
  if (!row) throw new ApiError(404, "NOT_FOUND", "Image not found");
  await requireBusiness(actor, row.seller_business_id, "SELLER");
  if (row.status === "READY") { response.json({ data: { id: imageId, status: "READY" } }); return; }
  if (row.status === "PENDING" && new Date(row.expires_at).getTime() <= Date.now()) {
    await pool.query("update app.listing_images set status='REJECTED' where id=$1 and status='PENDING' and expires_at<=now()", [imageId]);
    throw new ApiError(410, "UPLOAD_EXPIRED", "Upload intent expired; request a new one");
  }
  const leaseId = crypto.randomUUID();
  if (!await claimListingImage(lotId, imageId, leaseId)) {
    throw new ApiError(409, "IMAGE_NOT_READY", "Image is processing or cannot be completed");
  }
  try {
    const downloaded = await storage().download(row.original_path);
    if (downloaded.error || !downloaded.data) throw new ApiError(409, "UPLOAD_INCOMPLETE", "Uploaded image is unavailable");
    const bytes = Buffer.from(await downloaded.data.arrayBuffer());
    if (bytes.length < 1 || bytes.length > row.max_bytes) throw new ApiError(400, "INVALID_IMAGE", "Uploaded size differs from intent");
    let normalized: Buffer;
    try {
      const input = sharp(bytes, { limitInputPixels: 24_000_000, failOn: "error" });
      const metadata: Metadata = await input.metadata();
      if ((row.mime_type === "image/jpeg" && metadata.format !== "jpeg") ||
        (row.mime_type === "image/png" && metadata.format !== "png")) throw new Error("format mismatch");
      normalized = await input.rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 78 }).toBuffer();
    } catch {
      throw new ApiError(400, "INVALID_IMAGE", "Image could not be decoded");
    }
    const displayPath = `listing-images/${lotId}/${imageId}-${leaseId}.webp`;
    const displayMetadata = await sharp(normalized).metadata();
    if (!displayMetadata.width || !displayMetadata.height) {
      throw new ApiError(400, "INVALID_IMAGE", "Image dimensions are unavailable");
    }
    await registerListingImageDerivative(imageId, leaseId, displayPath);
    const upload = await storage().upload(displayPath, normalized, { contentType: "image/webp", upsert: false });
    if (upload.error) throw new ApiError(503, "STORAGE_UNAVAILABLE", "Could not save normalized image");
    const updated = await publishListingImage(imageId, leaseId, displayPath,
      displayMetadata.width, displayMetadata.height);
    if (!updated) {
      try {
        const removed = await storage().remove([displayPath]);
        if (!removed.error) await markListingImageDerivativeCleaned(displayPath, leaseId);
      } catch { /* The durable derivative queue retries cleanup. */ }
      throw new ApiError(409, "IMAGE_NOT_READY", "Image completion was superseded");
    }
    response.json({ data: updated });
  } catch (error) {
    const invalid = error instanceof ApiError && error.code === "INVALID_IMAGE";
    await releaseListingImage(imageId, leaseId, invalid);
    throw error;
  }
}));

router.get("/lots/:lotId/images", asyncRoute(async (request, response) => {
  const lotId = parse(uuid, request.params.lotId);
  const found = await pool.query("select id,display_path,width,height from app.listing_images where lot_id=$1 and status='READY' order by created_at,id", [lotId]);
  const data = await Promise.all(found.rows.map(async (row) => {
    const signed = await storage().createSignedUrl(row.display_path, 300);
    if (signed.error || !signed.data?.signedUrl) {
      throw new ApiError(503, "STORAGE_UNAVAILABLE", "Could not create image read URL");
    }
    return { id: row.id, width: row.width, height: row.height,
      signedUrl: signed.data.signedUrl, expiresInSeconds: 300 };
  }));
  response.json({ data });
}));

export default router;
