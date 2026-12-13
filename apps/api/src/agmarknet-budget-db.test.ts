import { afterAll, expect, it } from 'vitest';
import { adminPool, authPool, pool } from './db.js';
import {
  RESERVE_AGMARKNET_MODAL_SQL,
  reserveAgmarknetModalFetch,
} from './agmarknet-budget.js';

afterAll(async () => {
  await Promise.all([adminPool.end(), authPool.end(), pool.end()]);
});

it('atomically rejects the second provider fetch for one India day', async () => {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const day = '1900-01-08';
    const first = await client.query(RESERVE_AGMARKNET_MODAL_SQL, [1, day]);
    const second = await client.query(RESERVE_AGMARKNET_MODAL_SQL, [1, day]);
    expect(first.rows[0]?.requests).toBe(1);
    expect(second.rowCount).toBe(0);
    const nextDay = await client.query(RESERVE_AGMARKNET_MODAL_SQL, [
      1,
      '1900-01-09',
    ]);
    expect(nextDay.rows[0]?.requests).toBe(1);
  } finally {
    await client.query('rollback');
    client.release();
  }
});

it('uses the India calendar date for a fetch reservation', async () => {
  const days: string[] = [];
  const queryable = {
    query: async (_sql: string, params: unknown[]) => {
      days.push(String(params[1]));
      return { rowCount: 1 };
    },
  } as unknown as Parameters<typeof reserveAgmarknetModalFetch>[2];
  expect(
    await reserveAgmarknetModalFetch(
      1,
      Date.parse('2026-12-08T18:29:59Z'),
      queryable,
    ),
  ).toBe(true);
  expect(
    await reserveAgmarknetModalFetch(
      1,
      Date.parse('2026-12-08T18:30:00Z'),
      queryable,
    ),
  ).toBe(true);
  expect(days).toEqual(['2026-12-08', '2026-12-09']);
});
