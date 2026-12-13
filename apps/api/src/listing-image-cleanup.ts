import { randomUUID } from "node:crypto";
import { adminPool } from "./db.js";
import { config } from "./config.js";
import { reportUnexpected } from "./observability.js";
import { storage } from "./storage.js";
import { contextualLogger } from "./logging.js";

// A signed upload remains usable for two hours. Wait an extra hour before
// removing a rejected original so a late upload cannot recreate it afterward.
const cleanupAge = "interval '3 hours'";

export async function expireListingImageIntents(): Promise<number> {
  const result = await adminPool.query(
    `with expired as (
       select id from app.listing_images
       where (status='PENDING' and expires_at<=now())
          or (status='PROCESSING' and expires_at<=now()
            and processing_started_at<now()-interval '10 minutes')
       order by expires_at,id limit 100 for update skip locked
     )
     update app.listing_images i set status='REJECTED',
       processing_started_at=null,processing_lease_id=null
     from expired e where i.id=e.id`,
  );
  return result.rowCount ?? 0;
}

export async function processListingImageCleanupOne(): Promise<"cleaned" | "failed" | null> {
  if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY) return null;
  const leaseId = randomUUID();
  const claimed = await adminPool.query<{ id: string; original_path: string }>(
    `with due as (
       select id from app.listing_images
       where status='REJECTED' and storage_cleaned_at is null
         and created_at<now()-${cleanupAge} and storage_cleanup_next_at<=now()
         and (storage_cleanup_locked_at is null
           or storage_cleanup_locked_at<now()-interval '5 minutes')
       order by storage_cleanup_next_at,created_at,id
       limit 1 for update skip locked
     )
     update app.listing_images i set storage_cleanup_lease_id=$1,
       storage_cleanup_locked_at=now(),storage_cleanup_attempts=storage_cleanup_attempts+1
     from due where i.id=due.id returning i.id,i.original_path`, [leaseId],
  );
  const image = claimed.rows[0];
  if (!image) return null;
  try {
    const removed = await storage().remove([image.original_path]);
    if (removed.error) throw removed.error;
    await adminPool.query(
      `update app.listing_images set storage_cleaned_at=now(),
         storage_cleanup_lease_id=null,storage_cleanup_locked_at=null
       where id=$1 and storage_cleanup_lease_id=$2 and status='REJECTED'`,
      [image.id, leaseId],
    );
    return "cleaned";
  } catch (error) {
    await adminPool.query(
      `update app.listing_images set storage_cleanup_lease_id=null,
         storage_cleanup_locked_at=null,storage_cleanup_next_at=now()+interval '15 minutes'
       where id=$1 and storage_cleanup_lease_id=$2`, [image.id, leaseId],
    );
    contextualLogger().error({ imageId: image.id,
      errorType: error instanceof Error ? error.name : "UnknownError" }, "Listing image cleanup failed");
    reportUnexpected(error, { worker: "listing-image-cleanup" });
    return "failed";
  }
}

export async function processListingDerivativeCleanupOne(): Promise<"cleaned" | "retained" | "failed" | null> {
  if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY) return null;
  const leaseId = randomUUID();
  const claimed = await adminPool.query<{ path: string; image_id: string }>(
    `with due as (
       select path from app.listing_image_derivatives
       where retained_at is null and cleaned_at is null
         and created_at<now()-interval '15 minutes' and cleanup_next_at<=now()
         and (cleanup_locked_at is null or cleanup_locked_at<now()-interval '5 minutes')
       order by cleanup_next_at,created_at,path limit 1 for update skip locked
     )
     update app.listing_image_derivatives d set cleanup_lease_id=$1,
       cleanup_locked_at=now(),cleanup_attempts=cleanup_attempts+1
     from due where d.path=due.path returning d.path,d.image_id`, [leaseId],
  );
  const derivative = claimed.rows[0];
  if (!derivative) return null;
  try {
    const published = await adminPool.query(
      `select 1 from app.listing_images
       where id=$1 and display_path=$2 and status='READY'`,
      [derivative.image_id, derivative.path],
    );
    if (published.rowCount) {
      await adminPool.query(
        `update app.listing_image_derivatives set retained_at=now(),
           cleanup_lease_id=null,cleanup_locked_at=null
         where path=$1 and cleanup_lease_id=$2`, [derivative.path, leaseId],
      );
      return "retained";
    }
    const removed = await storage().remove([derivative.path]);
    if (removed.error) throw removed.error;
    await adminPool.query(
      `update app.listing_image_derivatives set cleaned_at=now(),
         cleanup_lease_id=null,cleanup_locked_at=null
       where path=$1 and cleanup_lease_id=$2`, [derivative.path, leaseId],
    );
    return "cleaned";
  } catch (error) {
    await adminPool.query(
      `update app.listing_image_derivatives set cleanup_lease_id=null,
         cleanup_locked_at=null,cleanup_next_at=now()+interval '15 minutes'
       where path=$1 and cleanup_lease_id=$2`, [derivative.path, leaseId],
    );
    contextualLogger().error({ imageId: derivative.image_id,
      errorType: error instanceof Error ? error.name : "UnknownError" }, "Listing derivative cleanup failed");
    reportUnexpected(error, { worker: "listing-derivative-cleanup" });
    return "failed";
  }
}
