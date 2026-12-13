import { afterAll, expect, it } from 'vitest';
import { adminPool, authPool, pool } from './db.js';
import {
  GEOAPIFY_BUDGET_WAIT_SQL,
  RESERVE_GEOAPIFY_SQL,
  SETTLE_GEOAPIFY_SQL,
} from './geoapify-budget.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('atomically reserves credits and refuses daily or per-second overflow as the runtime role', async () => {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query(
      `update app.geoapify_request_budget
       set utc_day=(now() at time zone 'UTC')::date,
           credits_reserved=2899,
           second_bucket=date_trunc('second',now()),
           requests_this_second=0 where singleton=true`,
    );
    expect((await client.query(RESERVE_GEOAPIFY_SQL, [1])).rowCount).toBe(1);
    expect((await client.query(RESERVE_GEOAPIFY_SQL, [1])).rowCount).toBe(0);
    expect(
      (await client.query(GEOAPIFY_BUDGET_WAIT_SQL, [21])).rows[0]
        .within_day_budget,
    ).toBe(false);

    await client.query(
      `update app.geoapify_request_budget
       set utc_day=((now() at time zone 'UTC')::date-1),
           credits_reserved=2900,
           second_bucket=date_trunc('second',now()),
           requests_this_second=4 where singleton=true`,
    );
    expect((await client.query(RESERVE_GEOAPIFY_SQL, [21])).rowCount).toBe(0);
    const waitState = (await client.query(GEOAPIFY_BUDGET_WAIT_SQL, [21]))
      .rows[0];
    expect(waitState.within_day_budget).toBe(true);
    expect(waitState.retry_after_ms).toBeGreaterThanOrEqual(0);
    expect(waitState.retry_after_ms).toBeLessThanOrEqual(1000);
    await client.query(
      `update app.geoapify_request_budget
       set requests_this_second=0 where singleton=true`,
    );
    const reset = await client.query<{ credits_reserved: number }>(
      RESERVE_GEOAPIFY_SQL,
      [21],
    );
    expect(reset.rows[0]?.credits_reserved).toBe(21);
    const day = (
      await client.query("select (now() at time zone 'UTC')::date::text as day")
    ).rows[0].day;
    expect((await client.query(SETTLE_GEOAPIFY_SQL, [20, day])).rowCount).toBe(
      1,
    );
    const settled = (
      await client.query(
        'select credits_reserved,requests_this_second from app.geoapify_request_budget',
      )
    ).rows[0];
    expect(settled).toMatchObject({
      credits_reserved: 1,
      requests_this_second: 1,
    });
    expect(
      (await client.query(SETTLE_GEOAPIFY_SQL, [20, '2000-01-01'])).rowCount,
    ).toBe(0);
  } finally {
    await client.query('rollback');
    client.release();
  }
});
