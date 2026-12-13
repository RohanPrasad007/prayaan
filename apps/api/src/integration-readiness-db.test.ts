import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { afterAll, expect, it } from 'vitest';
import { adminPool, authPool, pool } from './db.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
assertIsolatedAdminFixture();
afterAll(async () => {
  await Promise.all([adminPool.end(), authPool.end(), pool.end()]);
});

it('reports stale completion independently of schedule configuration and exits nonzero until a fresh tick exists', async () => {
  const saved = (
    await adminPool.query(
      'select last_completed_at from app.worker_heartbeat where singleton',
    )
  ).rows[0];
  const check = () => {
    const result = spawnSync(
      process.execPath,
      [
        resolve('../../node_modules/tsx/dist/cli.mjs'),
        'src/check-integrations.ts',
      ],
      {
        encoding: 'utf8',
        timeout: 20000,
        env: {
          ...process.env,
          WORKER_PUBLIC_URL: 'https://worker.example.test',
          QSTASH_TOKEN: '',
          QSTASH_CURRENT_SIGNING_KEY: '',
          QSTASH_NEXT_SIGNING_KEY: '',
        },
      },
    );
    const start = result.stdout.indexOf('{\n');
    expect(start, result.stderr).toBeGreaterThanOrEqual(0);
    return {
      exit: result.status,
      report: JSON.parse(result.stdout.slice(start)),
    };
  };
  try {
    await adminPool.query(
      "insert into app.worker_heartbeat(singleton,last_completed_at) values(true,now()-interval '1 hour') on conflict(singleton) do update set last_completed_at=excluded.last_completed_at",
    );
    const stale = check();
    expect(stale.exit).toBe(1);
    expect(stale.report.worker).toMatchObject({
      completionStatus: 'unavailable',
      alert: 'WORKER_STALE',
    });
    await adminPool.query(
      'update app.worker_heartbeat set last_completed_at=now() where singleton',
    );
    const recent = check();
    expect(recent.exit).toBe(0);
    expect(recent.report.worker).toMatchObject({
      completionStatus: 'recent',
      alert: null,
    });
  } finally {
    if (saved)
      await adminPool.query(
        'update app.worker_heartbeat set last_completed_at=$1 where singleton',
        [saved.last_completed_at],
      );
    else
      await adminPool.query('delete from app.worker_heartbeat where singleton');
  }
}, 60000);
