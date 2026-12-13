import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { expect, it } from 'vitest';
import { config } from './config.js';
import { migrationLockKeys } from './migration-ledger.js';

it('renames only worker metadata atomically while preserving the endpoint, secrets and schedule', async () => {
  assertIsolatedAdminFixture();
  const client = new pg.Client({ connectionString: config.DATABASE_URL });
  await client.connect();
  try {
    await client.query('begin');
    const extensions = await client.query(
      "select to_regclass('cron.job') is not null as cron,to_regclass('vault.secrets') is not null as vault",
    );
    if (!extensions.rows[0].cron)
      await client.query(`
      create schema if not exists cron;
      create table cron.job(jobid bigint generated always as identity primary key,jobname text,schedule text,command text,active boolean default true,database text default current_database(),username text default current_user);
      create function cron.schedule(text,text,text) returns bigint language sql as $fn$ insert into cron.job(jobname,schedule,command) values($1,$2,$3) returning jobid $fn$;
      create function cron.unschedule(bigint) returns boolean language sql as $fn$ with removed as(delete from cron.job where jobid=$1 returning 1) select exists(select 1 from removed) $fn$;
    `);
    if (!extensions.rows[0].vault)
      await client.query(`
      create schema if not exists vault;
      create table vault.secrets(id uuid default gen_random_uuid(),name text,secret text);
      create view vault.decrypted_secrets as select name,secret as decrypted_secret from vault.secrets;
      create function vault.create_secret(text,text) returns uuid language sql as $fn$ insert into vault.secrets(secret,name) values($1,$2) returning id $fn$;
    `);
    expect(
      (
        await client.query(
          "select count(*)::int as total from cron.job where jobname in ('vt-worker','prayaan-worker')",
        )
      ).rows[0].total,
    ).toBe(0);
    // Metadata adapter only. The uncommitted job can never execute or send HTTP.
    await client.query(
      "select vault.create_secret('https://worker.example.test','vt_worker_url')",
    );
    await client.query(
      "select vault.create_secret('controlled-fixture-secret','vt_worker_secret')",
    );
    await client.query(
      "select cron.schedule('vt-worker','*/2 * * * *','select vt_worker_url from vault.decrypted_secrets')",
    );
    for (const key of migrationLockKeys)
      await client.query(
        'select pg_advisory_xact_lock(hashtextextended($1,0))',
        [key],
      );
    const before = (
      await client.query(
        "select jobname,schedule,active from cron.job where jobname in ('vt-worker','prayaan-worker')",
      )
    ).rows;
    expect(before).toHaveLength(1);
    if (before[0].jobname === 'vt-worker')
      await client.query(
        readFileSync(
          new URL(
            '../../../infra/database/migrations/20261211017600_prayaan_worker_names.sql',
            import.meta.url,
          ),
          'utf8',
        ),
      );
    const current = (
      await client.query(
        "select jobname,schedule,active,position('vt_worker_' in command)=0 as canonical_references from cron.job where jobname in ('vt-worker','prayaan-worker')",
      )
    ).rows;
    expect(current).toEqual([
      {
        jobname: 'prayaan-worker',
        schedule: before[0].schedule,
        active: before[0].active,
        canonical_references: true,
      },
    ]);
    const entries = (
      await client.query(
        "select count(*)::int as configured from vault.secrets where name in ('prayaan_worker_url','prayaan_worker_secret')",
      )
    ).rows[0];
    expect(entries.configured).toBe(2);
  } finally {
    await client.query('rollback');
    await client.end();
  }
}, 60000);
