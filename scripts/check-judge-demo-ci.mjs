import pg from 'pg';
import { spawnSync } from 'node:child_process';

// Dedicated fresh CI database: never borrow the ordinary integration fixtures.
if (process.env.CI !== 'true')
  throw Error('Judge CI bootstrap is only available in CI');
const admin = new URL(
  process.env.CI_POSTGRES_ADMIN_URL || 'https://missing.invalid',
);
const owner = new URL(process.env.DATABASE_URL || 'https://missing.invalid');
const runtime = new URL(
  process.env.RUNTIME_DATABASE_URL || 'https://missing.invalid',
);
for (const target of [admin, owner, runtime]) {
  if (
    !['postgres:', 'postgresql:'].includes(target.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) ||
    target.hostname !== admin.hostname ||
    target.port !== admin.port
  )
    throw Error(
      'Judge CI bootstrap requires one explicit loopback PostgreSQL server',
    );
}
if (owner.pathname !== '/prayaan_test' || runtime.pathname !== '/prayaan_test')
  throw Error('Expected isolated integration source configuration');
owner.pathname = '/prayaan_judge_test';
runtime.pathname = '/prayaan_judge_test';
const client = new pg.Client({ connectionString: admin.toString() });
await client.connect();
try {
  // Intentionally refuse an existing database instead of resetting it.
  await client.query('create database prayaan_judge_test template template0');
} finally {
  await client.end();
}
const env = {
  ...process.env,
  DATABASE_URL: owner.toString(),
  RUNTIME_DATABASE_URL: runtime.toString(),
  JUDGE_DEMO_ENABLED: 'true',
  JUDGE_DEMO_INSTALLATION_ID: '11a899a0-7671-4f21-8b24-fddfa291ac51',
};
for (const args of [
  ['run', 'migrate', '--workspace=@vt/api', '--', 'apply'],
  ['run', 'set-runtime-password', '--workspace=@vt/api'],
  [
    'exec',
    '--workspace=@vt/api',
    '--',
    'vitest',
    'run',
    '--project',
    'judge-demo',
  ],
]) {
  const result = spawnSync('npm', args, { env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
