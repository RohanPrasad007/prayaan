import {
  assertIsolatedAdminFixture,
  isolatedFixtureRoster,
} from './isolated-admin-fixture.js';
import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import pg from 'pg';
import { config } from './config.js';

// Isolated synthetic vehicle/docs inside one owner transaction. No actual evidence,
// uploads, staff identities or existing decisions are changed; every insert rolls back.
it('projects decisions, replacement, expiry and parent approval with rollback fixtures and checks the real restricted-role boundary', async () => {
  assertIsolatedAdminFixture();
  const db = new pg.Client({ connectionString: config.DATABASE_URL });
  await db.connect();
  const fixtureOwner = randomUUID(),
    fixtureReviewer = randomUUID(),
    fixtureOutsider = randomUUID(),
    fixtureBusiness = randomUUID(),
    fixtureVehicle = randomUUID(),
    fixtureDocument = randomUUID();
  try {
    await db.query('begin');
    for (const user of [fixtureOwner, fixtureReviewer, fixtureOutsider])
      await db.query(
        'insert into better_auth."user"(id,name,email,"emailVerified") values($1,$2,$3,true)',
        [user, 'Document state fixture', `${user}@example.test`],
      );
    await isolatedFixtureRoster(
      db,
      [`${fixtureReviewer}@example.test`],
      ['ADMIN'],
    );
    await db.query(
      "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,'Document state fixture','FLEET_OWNER',$3)",
      [fixtureBusiness, `DOC-${fixtureBusiness}`, fixtureOwner],
    );
    await db.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
      [fixtureBusiness, fixtureOwner],
    );
    await db.query(
      "insert into app.business_capabilities(business_id,capability) values($1,'FLEET_OPERATOR')",
      [fixtureBusiness],
    );
    await db.query(
      "insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity) values($1,$2,$3,$4,'OPEN',1000,10,10)",
      [
        fixtureVehicle,
        `DOC-${fixtureVehicle}`,
        fixtureBusiness,
        `TST${fixtureVehicle.replaceAll('-', '').slice(0, 12)}`,
      ],
    );
    await db.query(
      "insert into app.vehicle_documents(id,vehicle_id,owner_business_id,document_type,file_name,storage_path,mime_type,file_size_bytes,status,uploaded_at,valid_until,uploaded_by_auth_user_id) values($1,$2,$3,'REGISTRATION_CERTIFICATE','controlled.pdf',$4,'application/pdf',10,'PENDING_REVIEW',now(),current_date+30,$5)",
      [
        fixtureDocument,
        fixtureVehicle,
        fixtureBusiness,
        `tests/${fixtureDocument}`,
        fixtureOwner,
      ],
    );
    await db.query('commit');
    // A separate restricted connection must observe the committed controlled template.
    await db.query('begin');
    await db.query("set local statement_timeout='15s'");
    const template = (
      await db.query(
        `select v.id,v.owner_business_id,m.auth_user_id from app.vehicles v join app.business_memberships m on m.business_id=v.owner_business_id and m.status='ACTIVE' where v.id=$1`,
        [fixtureVehicle],
      )
    ).rows[0];
    expect(template).toBeTruthy();
    const runtime = new pg.Client({
      connectionString: config.RUNTIME_DATABASE_URL,
    });
    await runtime.connect();
    try {
      const existing = (
        await db.query('select id from app.vehicle_documents where id=$1', [
          fixtureDocument,
        ])
      ).rows[0];
      expect(existing).toBeTruthy();
      await runtime.query('begin');
      await runtime.query("select set_config('app.actor_user_id',$1,true)", [
        template.auth_user_id,
      ]);
      expect(
        (
          await runtime.query(
            "select app.document_review_state('VEHICLE_DOCUMENT',$1) as state",
            [existing.id],
          )
        ).rows[0].state,
      ).toBeTruthy();
      const other = (
        await db.query(
          `select u.id from better_auth."user" u where app.approved_platform_role(lower(u.email)) is null and not exists(select 1 from app.business_memberships m where m.auth_user_id=u.id and m.business_id=$1 and m.status='ACTIVE') and u.id=$2`,
          [template.owner_business_id, fixtureOutsider],
        )
      ).rows[0];
      expect(other).toBeTruthy();
      await runtime.query("select set_config('app.actor_user_id',$1,true)", [
        other.id,
      ]);
      expect(
        (
          await runtime.query(
            "select app.document_review_state('VEHICLE_DOCUMENT',$1) as state",
            [existing.id],
          )
        ).rows[0].state,
      ).toBeNull();
      await runtime.query(
        "select set_config('app.actor_user_id','unknown-outsider',true)",
      );
      expect(
        (
          await runtime.query(
            "select app.document_review_state('VEHICLE_DOCUMENT',$1) as state",
            [existing.id],
          )
        ).rows[0].state,
      ).toBeNull();
    } finally {
      await runtime.query('rollback');
      await runtime.end();
    }

    const reviewer = (
      await db.query(`select id from better_auth."user" where id=$1`, [
        fixtureReviewer,
      ])
    ).rows[0].id;
    const vehicle = randomUUID();
    await db.query(
      `insert into app.vehicles select (jsonb_populate_record(null::app.vehicles,to_jsonb(v)||jsonb_build_object('id',$2::text,'public_ref',$2::text,'registration_number',$3::text,'verification_status','PENDING'))).* from app.vehicles v where v.id=$1`,
      [
        template.id,
        vehicle,
        `TS99ZZ${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`,
      ],
    );
    const types = [
      'REGISTRATION_CERTIFICATE',
      'FITNESS_CERTIFICATE',
      'INSURANCE_POLICY',
      'POLLUTION_UNDER_CONTROL',
    ];
    const ids: string[] = [];
    for (const type of types) {
      const id = randomUUID();
      ids.push(id);
      await db.query(
        `insert into app.vehicle_documents(id,vehicle_id,owner_business_id,document_type,file_name,storage_path,mime_type,file_size_bytes,status,uploaded_at,valid_until,uploaded_by_auth_user_id) values($1,$2,$3,$4,'controlled.pdf',($1::uuid)::text,'application/pdf',10,'PENDING_REVIEW',now(),current_date+365,$5)`,
        [id, vehicle, template.owner_business_id, type, template.auth_user_id],
      );
      await db.query(
        `insert into app.manual_document_reviews(vehicle_document_id,decision,checks_performed,reason,expires_on,reviewer_user_id) values($1,'MANUALLY_REVIEWED',array['PRIVATE STAFF CHECK'],'Owner-visible passing reason',current_date+30,$2)`,
        [id, reviewer],
      );
    }
    const read = async (id: string, actor = template.auth_user_id) => {
      await db.query("select set_config('app.actor_user_id',$1,true)", [actor]);
      return (
        await db.query(
          "select app.document_review_state('VEHICLE_DOCUMENT',$1) as state",
          [id],
        )
      ).rows[0].state;
    };
    let state = await read(ids[0]!);
    expect(state.manualReview.decision).toBe('MANUALLY_REVIEWED');
    expect(state.entityApproval).toMatchObject({
      status: 'PENDING',
      documentsCurrent: true,
      ready: false,
    });
    expect(JSON.stringify(state)).not.toContain('PRIVATE STAFF CHECK');
    expect(JSON.stringify(state)).not.toContain('reviewer_user_id');
    expect(await read(ids[0]!, 'unknown-outsider')).toBeNull();
    expect(await read(randomUUID())).toBeNull();
    expect(
      (
        await db.query(
          "select app.document_review_state('INVALID',$1) as state",
          [ids[0]],
        )
      ).rows[0].state,
    ).toBeNull();
    await db.query(
      "update app.vehicles set verification_status='VERIFIED' where id=$1",
      [vehicle],
    );
    expect((await read(ids[0]!)).entityApproval.ready).toBe(true);
    for (const decision of ['REJECTED', 'SUSPECTED_FORGERY']) {
      await db.query(
        `insert into app.manual_document_reviews(vehicle_document_id,decision,checks_performed,reason,reviewer_user_id,created_at) values($1,$2,array['PRIVATE CHECK'],'Unreadable registration; upload a clear copy',$3,clock_timestamp())`,
        [ids[0], decision, reviewer],
      );
      state = await read(ids[0]!);
      expect(state.manualReview).toMatchObject({
        decision,
        reason: 'Unreadable registration; upload a clear copy',
      });
      expect(state.entityApproval.ready).toBe(false);
    }
    await db.query(
      `insert into app.manual_document_reviews(vehicle_document_id,decision,checks_performed,reason,expires_on,reviewer_user_id,created_at) values($1,'MANUALLY_REVIEWED',array['CHECK'],'Expired review fixture',current_date-1,$2,clock_timestamp())`,
      [ids[0], reviewer],
    );
    state = await read(ids[0]!);
    expect(state.manualReview.expired).toBe(true);
    expect(state.entityApproval.ready).toBe(false);
    const replacement = randomUUID();
    await db.query(
      `insert into app.vehicle_documents(id,vehicle_id,owner_business_id,document_type,file_name,storage_path,mime_type,file_size_bytes,uploaded_by_auth_user_id,created_at) values($1,$2,$3,'REGISTRATION_CERTIFICATE','replacement.pdf',($1::uuid)::text,'application/pdf',10,$4,clock_timestamp())`,
      [replacement, vehicle, template.owner_business_id, template.auth_user_id],
    );
    expect((await read(ids[0]!)).isLatestSubmission).toBe(false);
    state = await read(replacement);
    expect(state).toMatchObject({
      isLatestSubmission: true,
      submissionStatus: 'UPLOAD_PENDING',
      manualReview: null,
    });
    expect(state.entityApproval.ready).toBe(false);
    expect(state.entityApproval.blockers.join(' ')).toContain(
      'submitted evidence required',
    );
  } finally {
    await db.query('rollback');
    await db.query('begin');
    await db.query('delete from app.vehicle_documents where id=$1', [
      fixtureDocument,
    ]);
    await db.query('delete from app.vehicles where id=$1', [fixtureVehicle]);
    await db.query(
      'delete from app.business_capabilities where business_id=$1',
      [fixtureBusiness],
    );
    await db.query(
      'delete from app.business_memberships where business_id=$1',
      [fixtureBusiness],
    );
    await db.query('delete from app.businesses where id=$1', [fixtureBusiness]);
    await db.query('delete from better_auth."user" where id=any($1::text[])', [
      [fixtureOwner, fixtureReviewer, fixtureOutsider],
    ]);
    await db.query('commit');
    await db.end();
  }
}, 30000);
