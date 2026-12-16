import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import pg from 'pg';
import { config } from './config.js';
import {
  assertIsolatedAdminFixture,
  isolatedFixtureRoster,
} from './isolated-admin-fixture.js';

it('limits final feedback to entitled actors and hides outdated decisions without audit identities', async () => {
  assertIsolatedAdminFixture();
  const client = new pg.Client({ connectionString: config.DATABASE_URL });
  await client.connect();
  const [owner, outsider, reviewer, fleet, vehicle, rejected] = Array.from(
    { length: 6 },
    () => randomUUID(),
  );
  try {
    await client.query('begin');
    await client.query("set local statement_timeout='15s'");
    // Own rollback-only rows; a fresh installation must not borrow a vehicle or
    // an unrelated user left behind by another integration file.
    for (const user of [owner, outsider, reviewer]) {
      await client.query(
        'insert into better_auth."user"(id,name,email,"emailVerified") values($1,$2,$3,true)',
        [user, 'Controlled feedback fixture', `${user}@example.test`],
      );
    }
    await isolatedFixtureRoster(
      client,
      [`${reviewer}@example.test`],
      ['ADMIN'],
    );
    await client.query(
      "insert into app.businesses(id,public_ref,name,kind,created_by) values($1::uuid,$1::text,'Feedback fixture','FLEET_OWNER',$2)",
      [fleet, owner],
    );
    await client.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
      [fleet, owner],
    );
    await client.query(
      "insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity) values($1::uuid,$1::text,$2,$1::text,'CLOSED',9000,40,100)",
      [vehicle, fleet],
    );

    const feedback = async (actor: string, id: string) => {
      await client.query('set local role prayaan_api');
      try {
        await client.query("select set_config('app.actor_user_id',$1,true)", [
          actor,
        ]);
        return (
          await client.query(
            "select app.entity_review_feedback('VEHICLE',$1) as value",
            [id],
          )
        ).rows[0].value;
      } finally {
        await client.query('reset role');
      }
    };
    expect(await feedback(outsider!, vehicle!)).toBeNull();
    const pending = await feedback(owner!, vehicle!);
    expect(Object.keys(pending).sort()).toEqual([
      'decidedAt',
      'decision',
      'officialVerification',
      'reason',
      'status',
    ]);
    expect(pending).toMatchObject({
      status: 'UNVERIFIED',
      decision: null,
      reason: null,
      decidedAt: null,
      officialVerification: false,
    });

    await client.query(
      `insert into app.vehicles select (jsonb_populate_record(null::app.vehicles,to_jsonb(v)||jsonb_build_object('id',$2::text,'public_ref',$2::text,'registration_number',$2::text,'verification_status','REJECTED'))).* from app.vehicles v where v.id=$1`,
      [vehicle, rejected],
    );
    await client.query(
      `insert into app.platform_audit(actor_user_id,action,target_kind,target_id,reason,request_id,idempotency_key)
      values($1,'ENTITY_VERIFICATION_REJECT','VEHICLE',$2,'Controlled final rejection: replace illegible evidence','controlled-rollback',$3)`,
      [reviewer, rejected, randomUUID()],
    );
    const decision = await feedback(owner!, rejected!);
    expect(decision).toMatchObject({
      status: 'REJECTED',
      decision: 'REJECT',
      reason: 'Controlled final rejection: replace illegible evidence',
      officialVerification: false,
    });
    expect(Object.keys(decision).sort()).toEqual(Object.keys(pending).sort());
    expect(await feedback(outsider!, rejected!)).toBeNull();
    expect(await feedback(reviewer!, rejected!)).toEqual(decision);

    await client.query(
      "update app.vehicles set verification_status='PENDING' where id=$1",
      [rejected],
    );
    expect(await feedback(owner!, rejected!)).toMatchObject({
      status: 'PENDING',
      decision: null,
      reason: null,
      decidedAt: null,
    });
  } finally {
    await client.query('rollback');
    await client.end();
  }
}, 60_000);
