import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { expect, it } from 'vitest';
import { config } from './config.js';

it('installs entity guards atomically and denies owner self-approval under the runtime role', async () => {
  const client = new pg.Client({ connectionString: config.DATABASE_URL });
  await client.connect();
  const user = randomUUID(),
    business = randomUUID(),
    vehicle = randomUUID();
  try {
    await client.query('begin');
    const installed = await client.query(
      "select exists(select 1 from information_schema.columns where table_schema='app' and table_name='vehicles' and column_name='verification_revision') as present",
    );
    if (!installed.rows[0].present)
      await client.query(
        readFileSync(
          new URL(
            '../../../infra/database/migrations/20261211017200_admin_entity_verification.sql',
            import.meta.url,
          ),
          'utf8',
        ),
      );
    const identities = await client.query(
      "select to_regprocedure('app.invalidate_changed_entity_identity()') is not null as present",
    );
    if (!identities.rows[0].present)
      await client.query(
        readFileSync(
          new URL(
            '../../../infra/database/migrations/20261211017300_entity_identity_verification_revision.sql',
            import.meta.url,
          ),
          'utf8',
        ),
      );
    await client.query(
      'insert into better_auth."user"(id,name,email,"emailVerified") values($1,\'Entity guard fixture\',$2,true)',
      [user, `${user}@example.invalid`],
    );
    await client.query(
      "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,'Entity guard fixture','FLEET_OWNER',$3)",
      [business, `GUARD-${business}`, user],
    );
    await client.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
      [business, user],
    );
    await client.query(
      "insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity) values($1,$2,$3,$4,'OPEN',1000,10,10)",
      [
        vehicle,
        `GUARD-${vehicle}`,
        business,
        `GJ01${vehicle.replaceAll('-', '').slice(0, 7).toUpperCase()}`,
      ],
    );
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      user,
    ]);
    await client.query('grant prayaan_api to current_user');
    await client.query('set local role prayaan_api');
    for (const status of ['VERIFIED', 'DEMO', 'REJECTED']) {
      await client.query('savepoint attempted_approval');
      await expect(
        client.query(
          'update app.vehicles set verification_status=$2 where id=$1',
          [vehicle, status],
        ),
      ).rejects.toMatchObject({ code: '42501' });
      await client.query('rollback to savepoint attempted_approval');
    }
    await client.query(
      "update app.vehicles set verification_status='PENDING' where id=$1",
      [vehicle],
    );
    expect(
      (
        await client.query('select app.manual_vehicle_ready($1) as ready', [
          vehicle,
        ])
      ).rows[0].ready,
    ).toBe(false);
    await client.query(
      "update app.vehicles set registration_number=registration_number||'X' where id=$1",
      [vehicle],
    );
    expect(
      (
        await client.query(
          'select verification_status,verification_revision from app.vehicles where id=$1',
          [vehicle],
        )
      ).rows[0],
    ).toEqual({ verification_status: 'PENDING', verification_revision: 1 });
    await client.query('reset role');
    const guards = await client.query(
      "select tgname from pg_trigger where tgname in ('drivers_platform_verification_guard','vehicles_platform_verification_guard','driver_submission_invalidates_verification','vehicle_submission_invalidates_verification','manual_review_invalidates_verification')",
    );
    expect(guards.rowCount).toBe(5);
  } finally {
    await client.query('rollback');
    await client.end();
  }
}, 60_000);
