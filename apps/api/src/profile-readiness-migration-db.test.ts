import { readFileSync } from 'node:fs';
import pg from 'pg';
import { expect, it } from 'vitest';
import { config } from './config.js';
it('rehearses the provenance migration atomically without rewriting existing facts or widening grants', async () => {
  const client = new pg.Client({ connectionString: config.DATABASE_URL });
  await client.connect();
  try {
    await client.query('begin');
    const priorPermissions = await client.query(
      `select has_table_privilege('prayaan_api','app.consignment_packing_versions','UPDATE') as mutable,has_function_privilege('prayaan_api','app.initialize_lot_packing(uuid)','EXECUTE') as runtime`,
    );
    const before = await client.query(
      `select count(*)::text as n,count(*) filter(where cargo_measurement_source='SELLER_CONFIRMED')::text as measured from app.consignments`,
    );
    const columns = await client.query(
      `select 1 from information_schema.columns where table_schema='app' and table_name='consignments' and column_name='packing_confirmed_by'`,
    );
    if (!columns.rowCount)
      await client.query(
        readFileSync(
          new URL(
            '../../../infra/database/migrations/20261212018300_profile_confirmed_readiness.sql',
            import.meta.url,
          ),
          'utf8',
        ),
      );
    const after = await client.query(
      `select count(*)::text as n,count(*) filter(where cargo_measurement_source='SELLER_CONFIRMED')::text as measured from app.consignments`,
    );
    expect(after.rows).toEqual(before.rows);
    const check = await client.query(
      `select pg_get_constraintdef(oid) as definition from pg_constraint where conname='consignments_cargo_measurement_source_check'`,
    );
    expect(check.rows[0].definition).toContain('SELLER_PROFILE_CONFIRMED');
    const permissions = await client.query(
      `select has_table_privilege('prayaan_api','app.consignment_packing_versions','UPDATE') as mutable,has_function_privilege('prayaan_api','app.initialize_lot_packing(uuid)','EXECUTE') as runtime`,
    );
    expect(permissions.rows).toEqual(priorPermissions.rows);
    const policies = await client.query(
      `select cmd from pg_policies where schemaname='app' and tablename='consignment_packing_versions' and cmd in ('UPDATE','ALL')`,
    );
    expect(policies.rows).toEqual([]);
    const fn = await client.query(
      `select pg_get_functiondef('app.initialize_lot_packing(uuid)'::regprocedure) as definition`,
    );
    expect(fn.rows[0].definition).toContain(
      "'finalPackedMeasurementRequired',false",
    );
  } finally {
    await client.query('rollback');
    await client.end();
  }
}, 60000);
