import { createHash } from 'node:crypto';
export type AuthScope = 'legacy' | 'vendor' | 'fleet' | 'driver';
type RateRule = { window: number; max: number };
type RateDecision = { allowed: boolean; retryAfter: number | null };
type RateStore = {
  consume(key: string, rule: RateRule): Promise<RateDecision>;
};
export const scopedRateKey = (scope: AuthScope, key: string) =>
  `vt:auth-rate:v2:${scope}:${createHash('sha256').update(key).digest('hex')}`;

const authConsumeScript = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
local ttl = redis.call('TTL', KEYS[1])
if count <= tonumber(ARGV[2]) then return {1, 0} end
return {0, math.max(ttl, 1)}
`;
export function redisRateStore(redis: {
  eval(script: string, keys: string[], args: number[]): Promise<unknown>;
}): RateStore {
  return {
    async consume(key, rule) {
      const storageKey = key.startsWith('vt:auth-rate:v2:')
        ? key
        : `vt:auth-rate:v1:${createHash('sha256').update(key).digest('hex')}`;
      const result = await redis.eval(
        authConsumeScript,
        [storageKey],
        [Math.max(1, Math.ceil(rule.window)), rule.max],
      );
      if (
        !Array.isArray(result) ||
        result.length !== 2 ||
        ![0, 1].includes(Number(result[0])) ||
        !Number.isFinite(Number(result[1])) ||
        (Number(result[0]) === 0 && Number(result[1]) < 1)
      )
        throw Error('RATE_LIMIT_STORE_UNAVAILABLE');
      return {
        allowed: Number(result[0]) === 1,
        retryAfter: Number(result[0]) === 1 ? null : Number(result[1]),
      };
    },
  };
}

/** Only read-only session checks migrate away from the shared bucket outright.
 * Other endpoints retain the live legacy aggregate guard as well as app scope,
 * so changing portal cannot multiply sign-in/OTP attempts during rollout. */
export function scopedAuthRateLimit(
  scope: AuthScope,
  scoped: RateStore,
  legacy: RateStore,
): RateStore {
  return {
    async consume(key, rule) {
      if (!key.endsWith('|/get-session')) {
        const aggregate = await legacy.consume(key, rule);
        if (!aggregate.allowed) return aggregate;
      }
      return scoped.consume(scopedRateKey(scope, key), rule);
    },
  };
}

type Query = (
  sql: string,
  params: unknown[],
) => Promise<{ rows: Record<string, unknown>[] }>;
/** One PostgreSQL upsert is the check/increment. No read-then-write counter race. */
export function databaseRateStore(query: Query, clock = Date.now): RateStore {
  let pruneAfter = 0;
  return {
    async consume(key, rule) {
      const now = clock();
      if (now >= pruneAfter) {
        pruneAfter = now + 60_000;
        // Bound maintenance; preserve live counters in both old and scoped keys.
        await query(
          `delete from better_auth."rateLimit" where id in
        (select id from better_auth."rateLimit" where "lastRequest" < $1 limit 1000)`,
          [now - 86_400_000],
        );
      }
      const result = await query(
        `insert into better_auth."rateLimit" (key,count,"lastRequest") values($1,1,$2)
      on conflict(key) do update set count=case when "rateLimit"."lastRequest" <= $3 then 1 else "rateLimit".count+1 end,"lastRequest"=$2
      where "rateLimit"."lastRequest" <= $3 or "rateLimit".count < $4 returning count`,
        [key, now, now - rule.window * 1000, rule.max],
      );
      if (result.rows.length) return { allowed: true, retryAfter: null };
      const previous = await query(
        'select "lastRequest" from better_auth."rateLimit" where key=$1',
        [key],
      );
      return {
        allowed: false,
        retryAfter: Math.max(
          1,
          Math.ceil(
            (Number(previous.rows[0]?.lastRequest ?? now) +
              rule.window * 1000 -
              now) /
              1000,
          ),
        ),
      };
    },
  };
}
