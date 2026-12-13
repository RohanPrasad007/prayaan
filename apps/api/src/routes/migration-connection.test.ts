import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { assertMigrationConnection } from '../migration-ledger.js';

it('requires session affinity for mutating migrations but permits read-only status', () => {
  const transaction =
    'postgresql://postgres.fixture:disposable@migration-test.pooler.supabase.com:6543/postgres';
  for (const mode of ['apply', 'adopt-existing', 'reconcile-reviewed'])
    expect(() => assertMigrationConnection(transaction, mode)).toThrow(
      'session advisory locks',
    );
  expect(() => assertMigrationConnection(transaction, 'status')).not.toThrow();
  expect(() =>
    assertMigrationConnection(
      'postgresql://postgres:disposable@db.fixture.supabase.co:6543/postgres',
      'apply',
    ),
  ).toThrow('session advisory locks');
  expect(() =>
    assertMigrationConnection(transaction.replace(':6543', ':5432'), 'apply'),
  ).not.toThrow();
  expect(() =>
    assertMigrationConnection(
      'postgresql://postgres:disposable@127.0.0.1:5432/prayaan_test',
      'apply',
    ),
  ).not.toThrow();
});
it('fails the actual CLI before attempting a transaction-pool connection', () => {
  const result = spawnSync(
    process.execPath,
    [resolve('../../node_modules/tsx/dist/cli.mjs'), 'src/migrate.ts', 'apply'],
    {
      env: {
        ...process.env,
        DATABASE_URL:
          'postgresql://postgres.fixture:disposable@migration-test.pooler.supabase.com:6543/postgres',
      },
      encoding: 'utf8',
      timeout: 10000,
    },
  );
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(
    'Migration writes require the owner session/direct connection',
  );
  expect(result.stderr).not.toContain('ENOTFOUND');
}, 20000);
