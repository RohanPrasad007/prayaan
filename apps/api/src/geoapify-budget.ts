import { pool } from './db.js';

export const RESERVE_GEOAPIFY_SQL = `update app.geoapify_request_budget
       set utc_day=(now() at time zone 'UTC')::date,
           credits_reserved=case when utc_day=(now() at time zone 'UTC')::date
             then credits_reserved+$1 else $1 end,
           second_bucket=date_trunc('second',now()),
           requests_this_second=case when second_bucket=date_trunc('second',now())
             then requests_this_second+1 else 1 end
     where singleton=true
       and (case when utc_day=(now() at time zone 'UTC')::date
         then credits_reserved else 0 end)+$1 <= 2900
       and (case when second_bucket=date_trunc('second',now())
         then requests_this_second else 0 end) < 4
     returning credits_reserved`;

export const GEOAPIFY_BUDGET_WAIT_SQL = `select (case when utc_day=(now() at time zone 'UTC')::date then credits_reserved else 0 end)+$1 <= 2900 as within_day_budget,
        greatest(0,ceil(extract(epoch from (second_bucket+interval '1 second'-now()))*1000))::int as retry_after_ms
       from app.geoapify_request_budget where singleton=true`;

/** Reserve credits before an outbound call; database errors fail closed. */
export async function reserveGeoapifyCredits(
  credits: 1 | 21,
): Promise<boolean> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const result = await pool.query(RESERVE_GEOAPIFY_SQL, [credits]);
    if (result.rowCount === 1) return true;
    if (attempt === 2) return false;
    // Seven-leg previews can reach the shared four-request/second gate even
    // with sequential provider calls. Wait for its window, not the daily cap.
    const state = await pool.query(GEOAPIFY_BUDGET_WAIT_SQL, [credits]);
    if (!state.rows[0]?.within_day_budget) return false;
    const delay = Number(state.rows[0].retry_after_ms);
    if (!Number.isFinite(delay)) return false;
    await new Promise((resolve) =>
      setTimeout(resolve, Math.min(1100, Math.max(25, delay + 25))),
    );
  }
  return false;
}

export const SETTLE_GEOAPIFY_SQL = `update app.geoapify_request_budget set credits_reserved=greatest(0,credits_reserved-$1)
     where singleton=true and utc_day=$2::date and utc_day=(now() at time zone 'UTC')::date`;

// Each successful two-point route costs 1 + floor(distance / 500km).
// Keep the worst-case reservation for failures; only release proven excess.
export async function settleGeoapifyRouteCredits(
  distanceM: number,
  reservedAt: Date,
): Promise<void> {
  if (!Number.isFinite(distanceM) || distanceM < 1 || distanceM > 10_000_000)
    return;
  const refund = 21 - (1 + Math.floor(distanceM / 500_000));
  if (refund <= 0) return;
  await pool.query(SETTLE_GEOAPIFY_SQL, [
    refund,
    reservedAt.toISOString().slice(0, 10),
  ]);
}
