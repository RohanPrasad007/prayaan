import { createClient } from "@supabase/supabase-js";
import { config } from "./config.js";
import { ApiError } from "./errors.js";

export function storage(bucket = config.STORAGE_BUCKET) {
  if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY) {
    throw new ApiError(503, "STORAGE_UNAVAILABLE", "Supabase Storage is not configured");
  }
  return createClient(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(bucket);
}
