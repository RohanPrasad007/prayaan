import type { PoolClient } from "pg";
import { ApiError } from "./errors.js";

export async function requireActiveSubscription(client: PoolClient, businessId: string): Promise<void> {
  const active = await client.query(
    `select 1 from app.subscriptions where business_id=$1 and status='ACTIVE_DEMO'
       and starts_at<=now() and ends_at>now() limit 1`, [businessId],
  );
  if (!active.rowCount) throw new ApiError(409, "SUBSCRIPTION_REQUIRED", "An active subscription is required for new fleet work");
}
