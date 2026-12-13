import { createClient } from "@supabase/supabase-js";
import { config } from "./config.js";

async function main(): Promise<void> {
  if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Supabase Storage credentials are required");
  const client = createClient(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const options = {
    public: false,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    fileSizeLimit: "6MB",
  };
  const existing = await client.storage.getBucket(config.STORAGE_BUCKET);
  if (existing.error) {
    if (String(existing.error.statusCode) !== "404") throw existing.error;
    const created = await client.storage.createBucket(config.STORAGE_BUCKET, options);
    if (created.error) throw created.error;
    console.info(`Created private bucket ${created.data.name}`);
    return;
  }

  const currentTypes = existing.data.allowed_mime_types ?? [];
  const needsUpdate = existing.data.public
    || Number(existing.data.file_size_limit) !== 6_000_000
    || options.allowedMimeTypes.some((mimeType) => !currentTypes.includes(mimeType))
    || currentTypes.some((mimeType) => !options.allowedMimeTypes.includes(mimeType));
  if (!needsUpdate) {
    console.info(`Private bucket ${config.STORAGE_BUCKET} is configured`);
    return;
  }
  const updated = await client.storage.updateBucket(config.STORAGE_BUCKET, options);
  if (updated.error) throw updated.error;
  console.info(`Updated private bucket ${config.STORAGE_BUCKET}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
