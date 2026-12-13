import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const db = new URL(process.env.DATABASE_URL || 'postgresql://invalid/invalid');
const runtime = new URL(
  process.env.RUNTIME_DATABASE_URL || 'postgresql://invalid/invalid',
);
if (
  process.env.NODE_ENV !== 'test' ||
  [db, runtime].some(
    (url) => url.hostname !== '127.0.0.1' || url.pathname !== '/prayaan_test',
  )
) {
  throw new Error(
    'Vendor browser DB test requires NODE_ENV=test and both database URLs targeting loopback prayaan_test',
  );
}

const api = 'http://127.0.0.1:4100';
const vendor = 'http://127.0.0.1:3200';
const env = {
  ...process.env,
  NEXT_PUBLIC_VT_API_BASE_URL: api,
  BETTER_AUTH_URL: api,
  WEB_ORIGIN: vendor,
  VT_DB_BROWSER_JOURNEY: 'true',
};
const bin = process.execPath;
const root = fileURLToPath(new URL('..', import.meta.url));
const next = resolve(root, 'node_modules/next/dist/bin/next');
const vitest = resolve(root, 'node_modules/vitest/vitest.mjs');
function run(command, args, options = {}) {
  return spawn(command, args, { stdio: 'inherit', env, ...options });
}
function finished(child) {
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`Process exited ${code}`)),
    );
  });
}

await finished(
  run(bin, [next, 'build'], { cwd: resolve(root, 'apps/vendor-web') }),
);
const server = run(
  bin,
  [next, 'start', '--hostname', '127.0.0.1', '--port', '3200'],
  { cwd: resolve(root, 'apps/vendor-web'), stdio: 'ignore' },
);
try {
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null)
      throw new Error('Vendor server exited before becoming ready');
    try {
      const response = await fetch(`${vendor}/checkout`);
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {
      /* Still starting. */
    }
    await delay(500);
  }
  if (!ready) throw new Error('Vendor server did not become ready');
  await finished(
    run(
      bin,
      [
        vitest,
        'run',
        'src/vendor-checkout-browser-db.test.ts',
        '--maxWorkers=1',
        '--no-file-parallelism',
      ],
      { cwd: resolve(root, 'apps/api') },
    ),
  );
} finally {
  server.kill();
}
