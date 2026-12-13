import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { expect, it } from 'vitest';
import { config } from './config.js';
import {
  databaseRateStore,
  redisRateStore,
  scopedAuthRateLimit,
  scopedRateKey,
} from './scoped-auth-rate-limit.js';
import { Redis } from '@upstash/redis';

it('atomically bounds concurrent PostgreSQL consumes across pools, isolates app scopes and reopens expired windows', async () => {
  const pool = new pg.Pool({
    connectionString: config.DATABASE_URL,
    max: 4,
    connectionTimeoutMillis: 10000,
  });
  const fixture = `controlled-${randomUUID()}|/get-session`;
  const keys = ['vendor', 'fleet'].map((scope) =>
    scopedRateKey(scope as 'vendor' | 'fleet', fixture),
  );
  let now = Date.now();
  const store = databaseRateStore(
    async (sql, params) => {
      // Exercise consumes only; never prune another run's counters from a test.
      if (sql.startsWith('delete')) return { rows: [] };
      return pool.query(sql, params);
    },
    () => now,
  );
  try {
    const vendor = scopedAuthRateLimit('vendor', store, store),
      fleet = scopedAuthRateLimit('fleet', store, store);
    const concurrent = await Promise.all(
      Array.from({ length: 20 }, () =>
        vendor.consume(fixture, { window: 60, max: 7 }),
      ),
    );
    expect(concurrent.filter((r) => r.allowed)).toHaveLength(7);
    expect(
      concurrent.filter((r) => !r.allowed).every((r) => r.retryAfter === 60),
    ).toBe(true);
    expect(await fleet.consume(fixture, { window: 60, max: 7 })).toMatchObject({
      allowed: true,
    });
    expect(
      (
        await pool.query(
          'select count from better_auth."rateLimit" where key=$1',
          [keys[0]],
        )
      ).rows[0].count,
    ).toBe(7);
    now += 60000;
    expect(await vendor.consume(fixture, { window: 60, max: 7 })).toMatchObject(
      { allowed: true },
    );
  } finally {
    // Exact synthetic keys created here only. Never truncate or reset live limits.
    await pool.query(
      'delete from better_auth."rateLimit" where key=any($1::text[])',
      [keys],
    );
    await pool.end();
  }
}, 30000);

it.skipIf(!config.UPSTASH_REDIS_REST_URL || !config.UPSTASH_REDIS_REST_TOKEN)(
  'atomically bounds real Redis EVAL consumes and isolates app scopes using expiring fixture-only keys',
  async () => {
    const redis = new Redis({
      url: config.UPSTASH_REDIS_REST_URL!,
      token: config.UPSTASH_REDIS_REST_TOKEN!,
    });
    const store = redisRateStore(redis),
      key = `controlled-${randomUUID()}|/get-session`;
    const vendor = scopedAuthRateLimit('vendor', store, store),
      fleet = scopedAuthRateLimit('fleet', store, store);
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        vendor.consume(key, { window: 5, max: 3 }),
      ),
    );
    expect(results.filter((r) => r.allowed)).toHaveLength(3);
    expect(
      results
        .filter((r) => !r.allowed)
        .every((r) => Number(r.retryAfter) >= 1 && Number(r.retryAfter) <= 5),
    ).toBe(true);
    expect(await fleet.consume(key, { window: 5, max: 3 })).toMatchObject({
      allowed: true,
    });
    // Five-second fixture TTL expires itself; no flush/delete or live key reset.
  },
  30000,
);
