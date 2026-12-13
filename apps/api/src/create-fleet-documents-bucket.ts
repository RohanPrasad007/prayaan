import { createClient } from "@supabase/supabase-js";
import { config } from "./config.js";

async function main(): Promise<void> {
  if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Supabase Storage credentials are required");
  const client = createClient(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } });
  const options = { public: false, allowedMimeTypes: ["application/pdf", "image/jpeg", "image/png"],
    fileSizeLimit: 10_485_760 };
  const existing = await client.storage.getBucket(config.FLEET_DOCUMENT_BUCKET);
  if (existing.error && String(existing.error.statusCode) !== "404") throw existing.error;
  const result = existing.data
    ? await client.storage.updateBucket(config.FLEET_DOCUMENT_BUCKET, options)
    : await client.storage.createBucket(config.FLEET_DOCUMENT_BUCKET, options);
  if (result.error) throw result.error;
  console.info(`Private fleet document bucket ready: ${config.FLEET_DOCUMENT_BUCKET}`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
