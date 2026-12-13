import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import pg from 'pg';
import { config as loadEnv } from 'dotenv';

loadEnv({ path: 'apps/api/.env', quiet: true });
const source = process.env.DATABASE_URL;
const replay = process.env.REPLAY_DATABASE_URL;
if (!source || !replay)
  throw new Error('DATABASE_URL and REPLAY_DATABASE_URL are required');
const sourceUrl = new URL(source);
const replayUrl = new URL(replay);
if (!['postgres:', 'postgresql:'].includes(replayUrl.protocol))
  throw new Error('Replay target must be PostgreSQL');
const projectRef = (url) =>
  url.username.includes('.') ? url.username.split('.').at(-1) : null;
const configuredSupabaseRef = process.env.SUPABASE_URL
  ? new URL(process.env.SUPABASE_URL).hostname.split('.')[0]
  : null;
if (
  (sourceUrl.hostname === replayUrl.hostname &&
    ((sourceUrl.username === replayUrl.username &&
      sourceUrl.pathname === replayUrl.pathname) ||
      (projectRef(sourceUrl) &&
        projectRef(sourceUrl) === projectRef(replayUrl)))) ||
  (configuredSupabaseRef && configuredSupabaseRef === projectRef(replayUrl))
) {
  throw new Error('Replay target is the configured development project');
}
const client = new pg.Client({
  connectionString: replay,
  connectionTimeoutMillis: 10000,
});
await client.connect();
try {
  const result = await client.query(
    `select (to_regclass('prayaan_meta.schema_migrations') is not null or to_regclass('vt_meta.schema_migrations') is not null) as history,
            to_regclass('app.product_lots') is not null as app_tables`,
  );
  if (result.rows[0].history || result.rows[0].app_tables) {
    throw new Error(
      'Replay target is not empty; use a fresh disposable database',
    );
  }
} finally {
  await client.end();
}
const cli = resolve('node_modules/tsx/dist/cli.mjs');
async function migrate(mode) {
  const child = spawn(
    process.execPath,
    [cli, 'apps/api/src/migrate.ts', mode],
    {
      cwd: resolve('.'),
      env: { ...process.env, DATABASE_URL: replay },
      stdio: 'inherit',
    },
  );
  const code = await new Promise((resolveExit, reject) => {
    child.once('error', reject);
    child.once('exit', (exitCode) => resolveExit(exitCode));
  });
  if (code !== 0)
    throw new Error(`Migration ${mode} failed with exit code ${code}`);
}
await migrate('apply');
await migrate('status');
console.log('Fresh migration replay passed on the isolated target.');
