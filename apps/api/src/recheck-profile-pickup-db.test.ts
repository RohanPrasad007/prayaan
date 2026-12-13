import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { beforeEach, afterEach, expect, it } from 'vitest';
import { config } from './config.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
let db: pg.Client;
let id: Record<string, string>;
beforeEach(async () => {
  assertIsolatedAdminFixture();
  db = new pg.Client({ connectionString: config.DATABASE_URL });
  await db.connect();
  await db.query('begin');
  await db.query(
    readFileSync(
      new URL(
        '../../../infra/database/migrations/20261212018800_recheck_profile_pickup.sql',
        import.meta.url,
      ),
      'utf8',
    ).replace(
      'create function app.recheck_profile_pickup',
      'create or replace function app.recheck_profile_pickup',
    ),
  );
  id = Object.fromEntries(
    [
      'trip',
      'event',
      'driver',
      'vehicle',
      'cargo',
      'item',
      'evidence',
      'leg',
      'order',
      'seller',
      'fleet',
      'actor',
    ].map((k) => [k, randomUUID()]),
  );
  // Isolated SQL-policy fixture only: commercial gates are exercised separately
  // and replaced transactionally here to test status recovery/permission boundaries.
  await db.query(`create or replace function app.lock_driver_pickup_freight_ready(p_trip_id uuid,p_consignment_id uuid) returns boolean language sql as $$ select coalesce(nullif(current_setting('test.freight_ready',true),''),'true')::boolean $$;
    create or replace function app.direct_bank_pickup_ready(p_consignment_id uuid) returns boolean language sql as $$ select true $$`);
  await db.query("select set_config('app.actor_user_id',$1,true)", [id.actor]);
  await db.query('set local session_replication_role=replica');
  await db.query(
    'insert into better_auth."user"(id,name,email) values($1,\'Recheck fixture\',$2)',
    [id.actor, `${id.actor}@example.test`],
  );
  await db.query(
    "insert into app.businesses(id,public_ref,name,kind,created_by) values($1::uuid,$1::text,'Recheck fleet','FLEET_OWNER',$2)",
    [id.fleet, id.actor],
  );
  await db.query(
    "insert into app.drivers(id,public_ref,owner_business_id,auth_user_id,full_name,phone_e164,status,kyc_status) values($1::uuid,$1::text,$2,$3,'Recheck fixture','+919000000001','ACTIVE','APPROVED')",
    [id.driver, id.fleet, id.actor],
  );
  await db.query(
    "insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity) values($1::uuid,$1::text,$2,$1::text,'CLOSED',19000,58,600)",
    [id.vehicle, id.fleet],
  );
  await db.query(
    "insert into app.trips(id,public_ref,owner_business_id,planned_start_at,planned_end_at,status) values($1::uuid,$1::text,$2,now(),now()+interval '1 day','ACKNOWLEDGED')",
    [id.trip, id.fleet],
  );
  await db.query(
    "insert into app.driver_assignments(trip_id,driver_id,vehicle_id,acknowledgement_due_at,assigned_by,status) values($1,$2,$3,now(),$4,'ACKNOWLEDGED')",
    [id.trip, id.driver, id.vehicle, id.actor],
  );
  await db.query(
    "insert into app.consignments(id,public_ref,order_id,seller_business_id,status,is_cargo_ready,cargo_measurement_source,weight_kg,volume_m3,package_count) values($1::uuid,$1::text,$2,$3,'ASSIGNED',true,'SELLER_PROFILE_CONFIRMED',1020,2,20)",
    [id.cargo, id.order, id.seller],
  );
  await db.query(
    'insert into app.trip_consignments(trip_id,consignment_id) values($1,$2)',
    [id.trip, id.cargo],
  );
  await db.query(
    "insert into app.order_items(id,order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor) values($1,$2,$3,$1,'Rice','KG',1000,100,100000)",
    [id.item, id.order, id.seller],
  );
  await db.query(
    "insert into app.evidence_records(id,trip_id,driver_id,kind,storage_path,media_asset_id) values($1,$2,$3,'LOADING','synthetic-recheck',$1)",
    [id.evidence, id.trip, id.driver],
  );
  await db.query(
    "insert into app.pickup_handoff_codes(trip_id,consignment_id,issued_by_auth_user_id,code_hash,expires_at,consumed_at,verified_by_driver_id) values($1,$2,$3,'synthetic-not-a-code',now(),now(),$4)",
    [id.trip, id.cargo, id.actor, id.driver],
  );
  await db.query(
    "insert into app.load_events(id,trip_id,consignment_id,driver_id,kind,planned_weight_kg,actual_weight_kg,planned_package_count,actual_package_count,status,evidence_id) values($1,$2,$3,$4,'LOAD',1020,1020,20,20,'REVIEW_REQUIRED',$5)",
    [id.event, id.trip, id.cargo, id.driver, id.evidence],
  );
  await db.query(
    "insert into app.load_weight_assessments(load_event_id,baseline_kind,baseline_weight_kg,measured_weight_kg,delta_weight_kg,classification,measurement_source) values($1,'PROFILE_ALLOWANCE',1020,1020,0,'NO_BASELINE','DRIVER_REPORTED')",
    [id.event],
  );
  await db.query(
    'insert into app.load_event_items(load_event_id,order_item_id,planned_quantity,actual_quantity) values($1,$2,1000,1000)',
    [id.event, id.item],
  );
  await db.query(
    'insert into app.route_legs(id,trip_id,sequence,from_stop_id,to_stop_id,cargo_fit_reviewed_at,cargo_fit_reviewed_by) values($1,$2,1,$3,$4,now(),$5)',
    [id.leg, id.trip, randomUUID(), randomUUID(), id.actor],
  );
  await db.query(
    'insert into app.trip_leg_consignments(leg_id,consignment_id,allocated_minor) values($1,$2,0)',
    [id.leg, id.cargo],
  );
  await db.query('set local session_replication_role=origin');
});
afterEach(async () => {
  if (db) {
    await db.query('rollback');
    await db.end();
  }
});
async function recheck() {
  await db.query('set local role prayaan_api');
  const result = (
    await db.query('select app.recheck_profile_pickup($1,$2) as r', [
      id.trip,
      id.event,
    ])
  ).rows[0].r;
  await db.query('reset role');
  return result;
}
it('allows only a status transition with one audit event, retains all measurements, and safely repeats', async () => {
  const before = (
    await db.query(
      'select to_jsonb(e) as e from app.load_events e where id=$1',
      [id.event],
    )
  ).rows[0].e;
  expect(await recheck()).toMatchObject({
    eventId: id.event,
    status: 'RECORDED',
    rechecked: true,
  });
  const after = (
    await db.query(
      'select to_jsonb(e) as e from app.load_events e where id=$1',
      [id.event],
    )
  ).rows[0].e;
  expect({ ...after, status: before.status }).toEqual(before);
  expect(await recheck()).toMatchObject({
    status: 'RECORDED',
    rechecked: false,
  });
  expect(
    (
      await db.query(
        "select count(*)::int as n from app.trip_events where trip_id=$1 and kind='PICKUP_PROFILE_RECHECKED'",
        [id.trip],
      )
    ).rows[0].n,
  ).toBe(1);
  await db.query('set local role prayaan_api');
  // Correction policy now admits this Driver, but unaudited writes are still
  // rejected by the immutable-measurement trigger.
  await expect(
    db.query('update app.load_events set actual_weight_kg=1 where id=$1', [
      id.event,
    ]),
  ).rejects.toMatchObject({ code: '23514' });
});
it.each([
  [
    "update app.load_events set variance_note='Damaged packaging reported' where id=$1",
    'event',
    'PICKUP_REVIEW_STILL_REQUIRED',
  ],
  [
    'update app.load_weight_assessments set measured_weight_kg=1000 where load_event_id=$1',
    'event',
    'PICKUP_REVIEW_STILL_REQUIRED',
  ],
  [
    'update app.load_event_items set actual_quantity=100 where load_event_id=$1',
    'event',
    'PICKUP_REVIEW_STILL_REQUIRED',
  ],
  [
    'update app.load_events set actual_package_count=19 where id=$1',
    'event',
    'PICKUP_REVIEW_STILL_REQUIRED',
  ],
  [
    'update app.load_events set actual_weight_kg=1021 where id=$1',
    'event',
    'PICKUP_REVIEW_STILL_REQUIRED',
  ],
  [
    "update app.trips set status='IN_PROGRESS' where id=$1",
    'trip',
    'PICKUP_RECHECK_CLOSED',
  ],
  [
    "update app.load_weight_assessments set baseline_kind='ORDERED' where load_event_id=$1",
    'event',
    'PICKUP_REVIEW_STILL_REQUIRED',
  ],
  [
    'update app.consignments set cargo_measurement_source=null where id=$1',
    'cargo',
    'PICKUP_REVIEW_STILL_REQUIRED',
  ],
  [
    'update app.vehicles set payload_kg=1000 where id=$1',
    'vehicle',
    'PICKUP_REVIEW_STILL_REQUIRED',
  ],
  [
    'update app.route_legs set cargo_fit_reviewed_at=null,cargo_fit_reviewed_by=null where id=$1',
    'leg',
    'PICKUP_REVIEW_STILL_REQUIRED',
  ],
  [
    "update app.evidence_records set kind='UNLOADING' where id=$1",
    'evidence',
    'PICKUP_RECHECK_DENIED',
  ],
  [
    'update app.pickup_handoff_codes set revoked_at=now() where consignment_id=$1',
    'cargo',
    'PICKUP_RECHECK_DENIED',
  ],
] as const)(
  'keeps review unchanged for failed guard: %s',
  async (sql, key, code) => {
    await db.query('set local session_replication_role=replica');
    await db.query(sql, [id[key]]);
    await db.query('set local session_replication_role=origin');
    expect(await recheck()).toMatchObject({ code });
    expect(
      (
        await db.query('select status from app.load_events where id=$1', [
          id.event,
        ])
      ).rows[0].status,
    ).toBe('REVIEW_REQUIRED');
  },
);
it('denies a different actor and changed freight readiness', async () => {
  await db.query("select set_config('app.actor_user_id',$1,true)", [
    randomUUID(),
  ]);
  expect(await recheck()).toMatchObject({ code: 'PICKUP_RECHECK_DENIED' });
  await db.query("select set_config('app.actor_user_id',$1,true)", [id.actor]);
  await db.query("select set_config('test.freight_ready','false',true)");
  expect(await recheck()).toMatchObject({ code: 'FREIGHT_NOT_ACCEPTED' });
});

it('keeps a prior departure closed and exposes no public execution permission', async () => {
  await db.query(
    "insert into app.trip_events(trip_id,actor_user_id,kind) values($1,$2,'TRIP_STARTED')",
    [id.trip, id.actor],
  );
  expect(await recheck()).toMatchObject({ code: 'PICKUP_RECHECK_CLOSED' });
  const grants = await db.query(
    "select has_function_privilege('anon','app.recheck_profile_pickup(uuid,uuid)','EXECUTE') as anon,has_function_privilege('prayaan_api','app.recheck_profile_pickup(uuid,uuid)','EXECUTE') as runtime",
  );
  expect(grants.rows[0]).toEqual({ anon: false, runtime: true });
});

it('accepts a lighter valid saved observation without rewriting its profile assessment', async () => {
  await db.query('set local session_replication_role=replica');
  await db.query(
    'update app.load_events set actual_weight_kg=1000 where id=$1',
    [id.event],
  );
  await db.query(
    'update app.load_weight_assessments set measured_weight_kg=1000,delta_weight_kg=-20 where load_event_id=$1',
    [id.event],
  );
  await db.query('set local session_replication_role=origin');
  expect(await recheck()).toMatchObject({
    status: 'RECORDED',
    rechecked: true,
  });
  expect(
    (
      await db.query(
        'select measured_weight_kg,classification,delta_weight_kg from app.load_weight_assessments where load_event_id=$1',
        [id.event],
      )
    ).rows[0],
  ).toMatchObject({
    measured_weight_kg: '1000.000',
    classification: 'NO_BASELINE',
    delta_weight_kg: '-20.000',
  });
});
