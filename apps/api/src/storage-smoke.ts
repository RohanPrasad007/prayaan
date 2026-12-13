import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { config } from "./config.js";
import { storage } from "./storage.js";

async function main(): Promise<void> {
  const bucket = storage();
  const prefix = `integration-smoke/${randomUUID()}`;
  const originalPath = `${prefix}/original.png`;
  const fleetDocumentBucket = config.STORAGE_BUCKET === config.FLEET_DOCUMENT_BUCKET;
  const displayPath = `${prefix}/display.${fleetDocumentBucket ? "png" : "webp"}`;
  const paths = [originalPath, displayPath];
  try {
    const original = await sharp({ create: { width: 24, height: 24, channels: 3, background: "#ad701e" } }).png().toBuffer();
    const intent = await bucket.createSignedUploadUrl(originalPath);
    if (intent.error || !intent.data) throw intent.error ?? new Error("No signed upload data");
    const uploaded = await bucket.uploadToSignedUrl(originalPath, intent.data.token, original, { contentType: "image/png" });
    if (uploaded.error) throw uploaded.error;

    const downloaded = await bucket.download(originalPath);
    if (downloaded.error || !downloaded.data) throw downloaded.error ?? new Error("Original download failed");
    const downloadedBytes = Buffer.from(await downloaded.data.arrayBuffer());
    assert.deepEqual(downloadedBytes, original);

    const display = fleetDocumentBucket
      ? await sharp(downloadedBytes).png().toBuffer()
      : await sharp(downloadedBytes).webp({ quality: 78 }).toBuffer();
    const derivative = await bucket.upload(displayPath, display, {
      contentType: fleetDocumentBucket ? "image/png" : "image/webp", upsert: true,
    });
    if (derivative.error) throw derivative.error;
    const signed = await bucket.createSignedUrl(displayPath, 60);
    if (signed.error || !signed.data) throw signed.error ?? new Error("Display signed URL failed");
    const read = await fetch(signed.data.signedUrl);
    assert.equal(read.status, 200, "Signed display URL must be readable");
    assert.deepEqual(Buffer.from(await read.arrayBuffer()), display);
    console.info(`Private Storage pipeline verified for ${config.STORAGE_BUCKET}`);
  } finally {
    const removed = await bucket.remove(paths);
    if (removed.error) throw removed.error;
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
