import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { expect, it } from 'vitest';
import { config } from './config.js';
import { migrationLedger, migrationLockKeys } from './migration-ledger.js';

it('preserves canonical runtime integrity, ledger and signed-claim isolation', async () => {
  const client = new pg.Client({ connectionString: config.DATABASE_URL });
  await client.connect();
  try {
    await client.query('begin');
    for (const key of migrationLockKeys)
      await client.query(
        'select pg_advisory_xact_lock(hashtextextended($1,0))',
        [key],
      );
    await client.query(
      "set local lock_timeout='5s'; set local statement_timeout='60s'",
    );
    const original = (
      await client.query(
        'select * from prayaan_meta.schema_migrations order by version',
      )
    ).rows;
    const ready = (
      await client.query(
        "select to_regclass('prayaan_meta.schema_migrations') is not null as present",
      )
    ).rows[0].present;
    if (!ready)
      await client.query(
        readFileSync(
          new URL(
            '../../../infra/database/migrations/20261211017500_prayaan_infra_compatibility.sql',
            import.meta.url,
          ),
          'utf8',
        ),
      );
    expect(await migrationLedger(client)).toBe(
      'prayaan_meta.schema_migrations',
    );
    expect(
      (
        await client.query(
          'select * from prayaan_meta.schema_migrations order by version',
        )
      ).rows,
    ).toEqual(original);
    const attrs = (
      await client.query(
        "select rolsuper,rolbypassrls,rolcreaterole,rolcreatedb from pg_roles where rolname='prayaan_api'",
      )
    ).rows[0];
    expect(attrs).toEqual({
      rolsuper: false,
      rolbypassrls: false,
      rolcreaterole: false,
      rolcreatedb: false,
    });
    expect(
      (
        await client.query(
          "select has_schema_privilege('prayaan_api','better_auth','USAGE') as allowed",
        )
      ).rows[0].allowed,
    ).toBe(false);
    const user = randomUUID(),
      business = randomUUID(),
      vehicle = randomUUID(),
      trip = randomUUID();
    await client.query(
      'insert into better_auth."user"(id,name,email,"emailVerified") values($1,\'Prayaan role fixture\',$2,true)',
      [user, `${user}@example.invalid`],
    );
    await client.query(
      "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,'Prayaan role fixture','FLEET_OWNER',$3)",
      [business, `BRIDGE-${business}`, user],
    );
    await client.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
      [business, user],
    );
    await client.query(
      "insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity) values($1,$2,$3,$4,'OPEN',1000,10,10)",
      [
        vehicle,
        `BRIDGE-${vehicle}`,
        business,
        `GJ01${vehicle.replaceAll('-', '').slice(0, 7).toUpperCase()}`,
      ],
    );
    await client.query(
      "insert into app.trips(id,public_ref,owner_business_id,planned_start_at,planned_end_at) values($1,$2,$3,now(),now()+interval '1 day')",
      [trip, `BRIDGE-${trip}`, business],
    );
    await client.query('grant prayaan_api to current_user');
    let revision = 0;
    for (const role of ['prayaan_api']) {
      await client.query(`set local role ${role}`);
      await client.query("select set_config('app.actor_user_id',$1,true)", [
        user,
      ]);
      for (const status of ['VERIFIED', 'DEMO', 'REJECTED']) {
        await client.query('savepoint forbidden_approval');
        await expect(
          client.query(
            'update app.vehicles set verification_status=$2 where id=$1',
            [vehicle, status],
          ),
        ).rejects.toMatchObject({ code: '42501' });
        await client.query('rollback to savepoint forbidden_approval');
      }
      await client.query(
        "update app.vehicles set registration_number=registration_number||'X' where id=$1",
        [vehicle],
      );
      revision++;
      expect(
        (
          await client.query(
            'select verification_revision from app.vehicles where id=$1',
            [vehicle],
          )
        ).rows[0].verification_revision,
      ).toBe(revision);
      await client.query("select set_config('app.actor_user_id',$1,true)", [
        randomUUID(),
      ]);
      expect(
        (
          await client.query('select id from app.vehicles where id=$1', [
            vehicle,
          ])
        ).rowCount,
      ).toBe(0);
      await client.query('reset role');
    }
    await client.query('set local role authenticated');
    for (const claims of [{ prayaan_user_id: user }]) {
      await client.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(claims),
      ]);
      expect(
        (
          await client.query(
            'select public.prayaan_realtime_can_read($1) as allowed',
            [`trip:${trip}`],
          )
        ).rows[0].allowed,
      ).toBe(true);
    }
    for (const claims of [
      { prayaan_user_id: randomUUID() },
      { vt_user_id: user },
      {},
    ]) {
      await client.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(claims),
      ]);
      expect(
        (
          await client.query(
            'select public.prayaan_realtime_can_read($1) as allowed',
            [`trip:${trip}`],
          )
        ).rows[0].allowed,
      ).toBe(false);
    }
    await client.query('reset role');
  } finally {
    await client.query('rollback');
    await client.end();
  }
}, 120_000);
