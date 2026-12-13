import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';

loadEnv({ path: 'apps/api/.env', quiet: true });
const env = { ...process.env };
for (const name of ['DATABASE_URL', 'RUNTIME_DATABASE_URL']) {
  if (!env[name]) throw new Error(`${name} is required for the transaction-pool test`);
  const url = new URL(env[name]);
  if (!url.hostname.endsWith('.pooler.supabase.com') || url.port !== '5432') {
    throw new Error(`${name} must target the Supabase session pool on port 5432`);
  }
  url.port = '6543';
  env[name] = url.toString();
}
const cli = resolve('node_modules/vitest/vitest.mjs');
const child = spawn(process.execPath, [cli, 'run', ...process.argv.slice(2)], {
  cwd: resolve('apps/api'), env, stdio: 'inherit',
});
child.on('exit', (code, signal) => { process.exitCode = signal ? 1 : code ?? 1; });
child.on('error', (error) => { console.error(error); process.exitCode = 1; });
