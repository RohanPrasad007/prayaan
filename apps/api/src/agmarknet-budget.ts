import type { Pool } from 'pg';
import { pool } from './db.js';

export const RESERVE_AGMARKNET_MODAL_SQL = `insert into app.agmarknet_modal_fetch_budget(day,requests)
 values ($2::date,1)
 on conflict (day) do update
   set requests=app.agmarknet_modal_fetch_budget.requests+1
   where app.agmarknet_modal_fetch_budget.requests<$1
 returning requests`;

export async function reserveAgmarknetModalFetch(
  limit: number,
  now = Date.now(),
  queryable: Pick<Pool, 'query'> = pool,
): Promise<boolean> {
  const indiaDay = new Date(now + 330 * 60_000).toISOString().slice(0, 10);
  const result = await queryable.query(RESERVE_AGMARKNET_MODAL_SQL, [
    limit,
    indiaDay,
  ]);
  return result.rowCount === 1;
}
