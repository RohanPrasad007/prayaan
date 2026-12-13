import type { PoolClient } from "pg";
import { ApiError, type Actor } from "./http.js";
// Keep this check inside the same transaction as the cargo mutation/code issue.
export async function requireConsignmentHandoffActor(
  client: PoolClient,
  actor: Actor,
  cargo: { seller_business_id: string },
): Promise<void> {
  const result = await client.query(
    `select 1
       from app.business_memberships m
       join app.businesses b on b.id=m.business_id and b.status='ACTIVE'
       join app.business_capabilities cap on cap.business_id=b.id and cap.status='ACTIVE'
      where m.auth_user_id=$1 and m.status='ACTIVE'
        and m.business_id=$2 and cap.capability='SELLER'
      limit 1`,
    [actor.userId, cargo.seller_business_id],
  );
  if (!result.rows[0]) throw new ApiError(403, "FORBIDDEN", "Business access denied");
}
