import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import pg from 'pg';
import { config } from './config.js';

it('limits final feedback to entitled actors and hides outdated decisions without audit identities', async () => {
  const owner = new pg.Client({ connectionString: config.DATABASE_URL });
  await owner.connect();
  try {
    await owner.query('begin');
    await owner.query("set local statement_timeout='15s'");
    const sample = (
      await owner.query(
        `select v.id,v.owner_business_id,m.auth_user_id from app.vehicles v join app.business_memberships m on m.business_id=v.owner_business_id and m.status='ACTIVE' limit 1`,
      )
    ).rows[0];
    expect(sample).toBeTruthy();
    const outsider = (
      await owner.query(
        `select u.id from better_auth."user" u where app.approved_platform_role(lower(u.email)) is null and not exists(select 1 from app.business_memberships m where m.business_id=$1 and m.auth_user_id=u.id and m.status='ACTIVE') limit 1`,
        [sample.owner_business_id],
      )
    ).rows[0];
    expect(outsider).toBeTruthy();
    const runtime = new pg.Client({
      connectionString: config.RUNTIME_DATABASE_URL,
    });
    await runtime.connect();
    try {
      for (const [actor, allowed] of [
        [sample.auth_user_id, true],
        [outsider.id, false],
      ] as const) {
        await runtime.query('begin');
        await runtime.query("select set_config('app.actor_user_id',$1,true)", [
          actor,
        ]);
        const value = (
          await runtime.query(
            "select app.entity_review_feedback('VEHICLE',$1) as feedback",
            [sample.id],
          )
        ).rows[0].feedback;
        expect(Boolean(value)).toBe(allowed);
        if (allowed)
          expect(Object.keys(value).sort()).toEqual([
            'decidedAt',
            'decision',
            'officialVerification',
            'reason',
            'status',
          ]);
        await runtime.query('rollback');
      }
    } finally {
      await runtime.end();
    }
    const id = randomUUID();
    await owner.query(
      `insert into app.vehicles select (jsonb_populate_record(null::app.vehicles,to_jsonb(v)||jsonb_build_object('id',$2::text,'public_ref',$2::text,'registration_number',$3::text,'verification_status','REJECTED'))).* from app.vehicles v where v.id=$1`,
      [
        sample.id,
        id,
        `TS99ZZ${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`,
      ],
    );
    await owner.query(
      `insert into app.platform_audit(actor_user_id,action,target_kind,target_id,reason,request_id,idempotency_key) values($1,'ENTITY_VERIFICATION_REJECT','VEHICLE',$2,'Controlled final rejection: replace illegible evidence','controlled-rollback',$3)`,
      [sample.auth_user_id, id, randomUUID()],
    );
    await owner.query('grant prayaan_api to current_user');
    await owner.query('set local role prayaan_api');
    await owner.query("select set_config('app.actor_user_id',$1,true)", [
      sample.auth_user_id,
    ]);
    expect(
      (
        await owner.query(
          "select app.entity_review_feedback('VEHICLE',$1) as value",
          [id],
        )
      ).rows[0].value,
    ).toMatchObject({
      status: 'REJECTED',
      decision: 'REJECT',
      reason: 'Controlled final rejection: replace illegible evidence',
    });
    await owner.query('reset role');
    await owner.query(
      "update app.vehicles set verification_status='PENDING' where id=$1",
      [id],
    );
    await owner.query('set local role prayaan_api');
    expect(
      (
        await owner.query(
          "select app.entity_review_feedback('VEHICLE',$1) as value",
          [id],
        )
      ).rows[0].value,
    ).toMatchObject({
      status: 'PENDING',
      decision: null,
      reason: null,
      decidedAt: null,
    });
  } finally {
    await owner.query('rollback');
    await owner.end();
  }
}, 60_000);
