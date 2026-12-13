import pg, { type PoolClient, type QueryResultRow } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { AsyncLocalStorage } from 'node:async_hooks';
import { config } from './config.js';
import { contextualLogger } from './logging.js';

// Ordinary API traffic runs as prayaan_api: a dedicated non-owner role with
// least-privilege grants that cannot bypass row-level security (plan §6.8.4).
// Provisioning tools can import pools before the runtime login is configured.
// HTTP startup preflight rejects an owner-backed runtime; it never serves via this fallback.
const runtimeUrl = config.RUNTIME_DATABASE_URL ?? config.DATABASE_URL;
const serverless = process.env.VERCEL === '1';
if (serverless) {
  const target = new URL(runtimeUrl);
  if (
    target.hostname.endsWith('.pooler.supabase.com') &&
    target.port !== '6543'
  ) {
    contextualLogger().warn(
      'Runtime database uses Supabase session pooler; configure RUNTIME_DATABASE_URL with the transaction pooler on port 6543 for Vercel',
    );
  }
}
const poolOptions = {
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: serverless ? 10_000 : 30_000,
};
// Each warm Vercel instance owns its own pool; use the transaction pooler for
// the deployed runtime connection. Transaction-bound authorization reuses the
// checked-out client instead of requiring a spare slot in this bounded pool.
export const pool = new pg.Pool({
  connectionString: runtimeUrl,
  max: serverless ? 4 : 8,
  ...poolOptions,
});
// Uses the same restricted Pool and actor-scoped query wrapper as raw SQL.
// SQL migrations remain the sole schema authority.
export const runtimeDb = drizzle({ client: pool });
export const actorContext = new AsyncLocalStorage<string>();

// Owner connection. Reserved for work that legitimately spans tenants or must
// manage the database itself: the Better Auth session layer, the outbox
// worker's system jobs, and provisioning scripts. Request handlers never use
// it. (Justified bypass per plan §6.8.4: worker/system jobs, not ordinary
// requests.)
export const adminPool = new pg.Pool({
  connectionString: config.DATABASE_URL,
  max: serverless ? 1 : 2,
  ...poolOptions,
});

export const authPool = new pg.Pool({
  connectionString: config.DATABASE_URL,
  max: serverless ? 1 : 3,
  ...poolOptions,
  options: '-c search_path=better_auth,public',
});

// pg emits an 'error' event when an idle pooled connection is dropped by a
// network or pooler. Without a listener Node terminates the API or worker.
// The pool removes that client and opens a replacement on the next query.
for (const [name, clientPool] of [
  ['runtime', pool],
  ['admin', adminPool],
  ['auth', authPool],
] as const) {
  clientPool.on('error', (error) => {
    contextualLogger().error(
      { pool: name, errorType: error.name },
      'Database idle connection dropped',
    );
  });
}

async function runTransaction<T>(
  clientPool: pg.Pool,
  run: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const startedAt = Date.now();
  const client = await clientPool.connect().catch((error: unknown) => {
    contextualLogger().error(
      {
        pool:
          clientPool === pool
            ? 'runtime'
            : clientPool === authPool
              ? 'auth'
              : 'admin',
        waitMs: Date.now() - startedAt,
        total: clientPool.totalCount,
        idle: clientPool.idleCount,
        waiting: clientPool.waitingCount,
        errorType: error instanceof Error ? error.name : 'UnknownError',
      },
      'Database connection acquisition failed',
    );
    throw error;
  });
  let inTransaction = false;
  try {
    await client.query('begin');
    inTransaction = true;
    if (clientPool === pool) {
      const actorId = actorContext.getStore();
      if (actorId)
        await client.query("select set_config('app.actor_user_id',$1,true)", [
          actorId,
        ]);
    }
    const result = await run(client);
    await client.query('commit');
    inTransaction = false;
    return result;
  } catch (error) {
    if (inTransaction) {
      try {
        await client.query('rollback');
      } catch {
        /* Preserve the original database error. */
      }
    }
    throw error;
  } finally {
    client.release();
  }
}

// Existing route queries use pool.query directly. Give each authenticated
// statement a short transaction so the actor setting is local to one checkout
// and cannot leak to the next request using the same pooled connection.
const unscopedQuery = pool.query.bind(pool);
pool.query = ((...args: unknown[]) => {
  if (!actorContext.getStore()) return Reflect.apply(unscopedQuery, pool, args);
  return runTransaction(
    pool,
    (client) =>
      Reflect.apply(client.query, client, args) as Promise<pg.QueryResult>,
  );
}) as typeof pool.query;

export async function transaction<T>(
  run: (client: PoolClient) => Promise<T>,
): Promise<T> {
  return runTransaction(pool, run);
}

export async function adminTransaction<T>(
  run: (client: PoolClient) => Promise<T>,
): Promise<T> {
  return runTransaction(adminPool, run);
}

export async function one<T extends QueryResultRow>(
  client: PoolClient,
  sql: string,
  params: unknown[],
): Promise<T> {
  const result = await client.query<T>(sql, params);
  if (!result.rows[0]) throw new Error('Expected a database row');
  return result.rows[0];
}
