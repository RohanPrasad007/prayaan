import { pool, transaction } from "./db.js";
import { ApiError } from "./errors.js";

export async function reserveListingImage(lotId: string, path: string, mimeType: string,
  sizeBytes: number, expiresAt = new Date(Date.now() + 119 * 60_000)):
  Promise<{ id: string; expires_at: Date }> {
  return transaction(async (client) => {
    // Every reservation for a listing takes the same row lock. Storage calls
    // happen outside this short transaction in the route handler.
    const locked = await client.query("select status from app.product_lots where id=$1 for update", [lotId]);
    if (!locked.rows[0]) throw new ApiError(404, "NOT_FOUND", "Listing not found");
    if (locked.rows[0].status === "ARCHIVED") throw new ApiError(409, "INVALID_STATE", "Archived listing cannot receive images");
    await client.query(
      `update app.listing_images set status='REJECTED'
       where lot_id=$1 and status='PENDING' and expires_at<=now()`, [lotId],
    );
    const count = await client.query<{ count: number }>(
      "select count(*)::int as count from app.listing_images where lot_id=$1 and status in ('PENDING','PROCESSING','READY')",
      [lotId],
    );
    if ((count.rows[0]?.count ?? 0) >= 10) throw new ApiError(409, "IMAGE_LIMIT", "Listing has ten images");
    const record = await client.query<{ id: string; expires_at: Date }>(
      `insert into app.listing_images(lot_id,original_path,mime_type,max_bytes,expires_at)
       values($1,$2,$3,$4,$5) returning id,expires_at`,
      [lotId, path, mimeType, sizeBytes, expiresAt],
    );
    if (!record.rows[0]) throw new Error("Image reservation returned no row");
    return record.rows[0];
  });
}

export async function claimListingImage(lotId: string, imageId: string, leaseId: string): Promise<boolean> {
  const claim = await pool.query(
    `update app.listing_images set status='PROCESSING',processing_started_at=now(),processing_lease_id=$3
     where id=$1 and lot_id=$2 and (
       (status='PENDING' and expires_at>now())
       or (status='PROCESSING' and processing_started_at<now()-interval '5 minutes'))
     returning id`, [imageId, lotId, leaseId],
  );
  return Boolean(claim.rowCount);
}

export async function registerListingImageDerivative(imageId: string, leaseId: string, path: string): Promise<void> {
  const registered = await pool.query(
    `insert into app.listing_image_derivatives(path,image_id,lease_id)
     select $3,id,$2 from app.listing_images
     where id=$1 and status='PROCESSING' and processing_lease_id=$2
       and processing_started_at>now()-interval '5 minutes'`,
    [imageId, leaseId, path],
  );
  if (!registered.rowCount) throw new ApiError(409, "IMAGE_NOT_READY", "Image processing lease expired");
}

export async function markListingImageDerivativeCleaned(path: string, leaseId: string): Promise<void> {
  await pool.query(
    `update app.listing_image_derivatives set cleaned_at=now()
     where path=$1 and lease_id=$2 and retained_at is null and cleanup_lease_id is null`,
    [path, leaseId],
  );
}

export async function publishListingImage(imageId: string, leaseId: string, displayPath: string,
  width: number, height: number): Promise<{ id: string; status: string; width: number; height: number } | null> {
  return transaction(async (client) => {
    const derivative = await client.query<{ cleanup_lease_id: string | null }>(
      `select cleanup_lease_id from app.listing_image_derivatives
       where path=$1 and image_id=$2 and lease_id=$3 and cleaned_at is null
       for update`, [displayPath, imageId, leaseId],
    );
    if (!derivative.rows[0] || derivative.rows[0].cleanup_lease_id) return null;
    const updated = await client.query<{ id: string; status: string; width: number; height: number }>(
      `update app.listing_images set display_path=$2,width=$3,height=$4,status='READY',
         verified_at=now(),processing_started_at=null,processing_lease_id=null
       where id=$1 and status='PROCESSING' and processing_lease_id=$5
         and processing_started_at>now()-interval '5 minutes'
       returning id,status,width,height`,
      [imageId, displayPath, width, height, leaseId],
    );
    if (!updated.rows[0]) return null;
    await client.query("update app.listing_image_derivatives set retained_at=now() where path=$1", [displayPath]);
    return updated.rows[0];
  });
}

export async function releaseListingImage(imageId: string, leaseId: string, invalid: boolean): Promise<void> {
  await pool.query(
    `update app.listing_images set status=case when $2::boolean then 'REJECTED'
       when expires_at<=now() then 'REJECTED' else 'PENDING' end,
       processing_started_at=null,processing_lease_id=null
     where id=$1 and status='PROCESSING' and processing_lease_id=$3`, [imageId, invalid, leaseId],
  );
}
