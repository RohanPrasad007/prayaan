import { Redis } from '@upstash/redis';
import { config } from './config.js';
import { authPool } from './db.js';
import {
  databaseRateStore,
  scopedAuthRateLimit,
  redisRateStore,
  type AuthScope,
} from './scoped-auth-rate-limit.js';

const redis =
  config.UPSTASH_REDIS_REST_URL && config.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: config.UPSTASH_REDIS_REST_URL,
        token: config.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

const upstashAuthRateLimit = redis ? redisRateStore(redis) : undefined;

const postgres = databaseRateStore((sql, params) =>
  authPool.query(sql, params),
);
export function authRateLimitForScope(scope: AuthScope) {
  // Existing Redis v1 hashing remains unchanged for the aggregate guard.
  const store = upstashAuthRateLimit ?? postgres;
  return scopedAuthRateLimit(scope, store, store);
}
