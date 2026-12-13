import { randomUUID } from "node:crypto";
import { config } from "./config.js";
import { adminTransaction } from "./db.js";
import { agmarknetPrices, type MarketPage } from "./market-data.js";
import { reportUnexpected } from "./observability.js";

type Claimed = { id: string; commodity: string; state: string; lease_id: string };

async function claim(targetWatchId?: string): Promise<Claimed | null> {
  return adminTransaction(async (client) => {
    const due = await client.query<Omit<Claimed, "lease_id">>(
      `select id,commodity,state from app.market_reference_watches
       where next_refresh_at<=now() and (locked_at is null or locked_at<now()-interval '2 minutes')
         and ($1::uuid is null or id=$1)
       order by next_refresh_at,id for update skip locked limit 1`, [targetWatchId ?? null],
    );
    const row = due.rows[0];
    if (!row) return null;
    const leaseId = randomUUID();
    await client.query(
      "update app.market_reference_watches set locked_at=now(),lease_id=$2 where id=$1",
      [row.id, leaseId],
    );
    return { ...row, lease_id: leaseId };
  });
}

export async function processMarketRefreshOne(targetWatchId?: string): Promise<boolean> {
  if (!config.DATA_GOV_IN_API_KEY || !config.AGMARKNET_RESOURCE_ID) return false;
  const watch = await claim(targetWatchId);
  if (!watch) return false;
  let page: MarketPage | null = null;
  try {
    // The durable observation must bypass the optional transient Redis cache.
    page = await agmarknetPrices(watch.commodity, watch.state || undefined,
      { offset: 0, limit: 50 }, false);
  } catch (error) {
    reportUnexpected(error, { worker: "market-reference" });
  }
  await adminTransaction(async (client) => {
    const updated = await client.query(
      `update app.market_reference_watches set lease_id=null,locked_at=null,
         next_refresh_at=now()+($3::integer * interval '1 hour'),
         last_success_at=case when $4::boolean then $5::timestamptz else last_success_at end,
         last_error_code=case when $4::boolean then null else 'PROVIDER_UNAVAILABLE' end
       where id=$1 and lease_id=$2 returning id`,
      [watch.id, watch.lease_id, page ? 24 : 1, Boolean(page), page?.fetchedAt ?? null],
    );
    if (!updated.rowCount || !page) return;
    await client.query(
      `insert into app.market_reference_snapshots
         (watch_id,source_resource_id,offset_rows,limit_rows,prices,has_more,fetched_at)
       values ($1,$2,$3,$4,$5::jsonb,$6,$7)`,
      [watch.id, config.AGMARKNET_RESOURCE_ID, page.offset, page.limit,
        JSON.stringify(page.prices), page.hasMore, page.fetchedAt],
    );
    // Keep a bounded history per exact query while retaining the newest
    // observation even if future provider attempts fail.
    await client.query(
      `delete from app.market_reference_snapshots s where s.watch_id=$1
         and s.id not in (
           select id from app.market_reference_snapshots where watch_id=$1
           order by fetched_at desc,id desc limit 30
         )`, [watch.id],
    );
  });
  return true;
}
