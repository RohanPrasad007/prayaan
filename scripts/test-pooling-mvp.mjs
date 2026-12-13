import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import dotenv from 'dotenv';
import { checkDatabaseTarget } from './check-db-target.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
dotenv.config({ path: path.join(root, 'apps/api/.env'), quiet: true });
const args = process.argv.slice(2);
if (args.some((arg) => arg !== '--live-routing'))
  throw new Error('Usage: node scripts/test-pooling-mvp.mjs [--live-routing]');
const env = { ...process.env };
checkDatabaseTarget(env);
for (const name of ['DATABASE_URL', 'RUNTIME_DATABASE_URL']) {
  if (!env[name]) continue;
  const target = new URL(env[name]);
  if (target.hostname.endsWith('.pooler.supabase.com')) {
    if (!['5432', '6543'].includes(target.port))
      throw new Error('Unexpected Supabase pooler port');
    target.port = '6543';
    env[name] = target.toString();
  }
}
const live = args.includes('--live-routing');
if (live && !env.GEOAPIFY_API_KEY && !env.ORS_API_KEY)
  throw new Error(
    'Configure a routing key in apps/api/.env before live routing tests',
  );
env.VT_POOL_LIVE_ROUTES = live ? '1' : '0';
console.log(
  live
    ? 'Pooling test: real road provider + controlled PostgreSQL fixtures'
    : 'Pooling test: fixture road provider + controlled PostgreSQL fixtures',
);
const child = spawn(
  process.execPath,
  [
    path.join(root, 'node_modules/vitest/vitest.mjs'),
    'run',
    'apps/api/src/active-pooling-http-db.test.ts',
    'apps/api/src/consignment-packing-db.test.ts',
    'apps/api/src/packing-profiles-db.test.ts',
    '--exclude',
    '**/dist/**',
    '--maxWorkers=1',
    // These checks use a remote PostgreSQL target, not a local in-memory DB.
    '--testTimeout=30000',
    '--hookTimeout=30000',
  ],
  { cwd: root, env, stdio: 'inherit' },
);
process.on('SIGINT', () => child.kill('SIGINT'));
process.on('SIGTERM', () => child.kill('SIGTERM'));
child.on('exit', (code, signal) => {
  process.exitCode = signal ? 1 : (code ?? 1);
});
child.on('error', (error) => {
  console.error(error.name);
  process.exitCode = 1;
});
