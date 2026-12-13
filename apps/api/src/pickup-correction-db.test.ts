import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import express from 'express';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
const fixture = vi.hoisted(() => ({ db: null as any, driver: null as any }));
vi.mock('./db.js', async (original) => ({
  ...(await original<any>()),
  transaction: async (work: any) => work(fixture.db),
}));
vi.mock('./routes/fleet.js', () => ({
  requireDriver: async () => fixture.driver,
}));
vi.mock('./pickup-freight-guard.js', () => ({
  requireDriverPickupFreight: async () => {},
  requirePickupFreight: async () => {},
}));
import execution from './routes/execution.js';
import { requireFirstPickupCapacity } from './first-pickup-measurement.js';
import { errorHandler } from './http.js';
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

it('audits a pickup correction and permits item/scale writes only in its revision transaction', async () => {
  await db.query('set local session_replication_role=replica');
  await db.query(
    'update app.load_event_items set actual_quantity=100 where load_event_id=$1',
    [id.event],
  );
  await db.query('set local session_replication_role=origin');
  await db.query('set local role prayaan_api');
  expect(
    (
      await db.query('select app.actor_can_correct_load($1,$2,$3) as allowed', [
        id.trip,
        id.cargo,
        id.driver,
      ])
    ).rows[0].allowed,
  ).toBe(true);
  const result = await db.query(
    "update app.load_events set correction_revision=correction_revision+1,correction_reason='Correct item typing mistake',status='RECORDED' where id=$1 returning id",
    [id.event],
  );
  expect(result.rowCount).toBe(1);
  await db.query(
    'update app.load_event_items set actual_quantity=1000 where load_event_id=$1',
    [id.event],
  );
  await db.query(
    'update app.load_weight_assessments set measured_weight_kg=1020 where load_event_id=$1',
    [id.event],
  );
  await db.query('reset role');
  const audit = (
    await db.query(
      'select previous_snapshot,reason from app.load_event_corrections where load_event_id=$1',
      [id.event],
    )
  ).rows;
  expect(audit).toHaveLength(1);
  expect(Number(audit[0].previous_snapshot.items[0].actual_quantity)).toBe(100);
  expect(audit[0].previous_snapshot.event.evidence_id).toBe(id.evidence);
  expect(
    (
      await db.query(
        'select actual_quantity from app.load_event_items where load_event_id=$1',
        [id.event],
      )
    ).rows[0].actual_quantity,
  ).toBe('1000.0000');
});
it('refuses correction after pickup custody transfers or by another Driver', async () => {
  await db.query('set local role prayaan_api');
  expect(
    (
      await db.query('select app.actor_can_correct_load($1,$2,$3) as allowed', [
        id.trip,
        id.cargo,
        randomUUID(),
      ])
    ).rows[0].allowed,
  ).toBe(false);
  await db.query('reset role');
  await db.query('set local session_replication_role=replica');
  await db.query(
    "update app.consignments set status='IN_TRANSIT' where id=$1",
    [id.cargo],
  );
  await db.query('set local session_replication_role=origin');
  await db.query('set local role prayaan_api');
  expect(
    (
      await db.query('select app.actor_can_correct_load($1,$2,$3) as allowed', [
        id.trip,
        id.cargo,
        id.driver,
      ])
    ).rows[0].allowed,
  ).toBe(false);
  expect(
    (
      await db.query(
        "update app.load_events set correction_revision=correction_revision+1,correction_reason='Not permitted now' where id=$1 returning id",
        [id.event],
      )
    ).rowCount,
  ).toBe(0);
});
it('cannot change an item outside an audited revision or approve a discrepancy directly', async () => {
  await db.query('set local role prayaan_api');
  expect(
    (
      await db.query(
        'update app.load_event_items set actual_quantity=1000 where load_event_id=$1 returning id',
        [id.event],
      )
    ).rowCount,
  ).toBe(0);
  await expect(
    db.query("update app.load_events set status='RECORDED' where id=$1", [
      id.event,
    ]),
  ).rejects.toMatchObject({ code: '23514' });
});

it('the correction endpoint accepts matching item quantities without Fleet review and rejects stale revision', async () => {
  fixture.db = db;
  fixture.driver = { id: id.driver };
  await db.query('set local session_replication_role=replica');
  await db.query(
    'update app.load_event_items set actual_quantity=100 where load_event_id=$1',
    [id.event],
  );
  await db.query('set local session_replication_role=origin');
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as any).actor = { userId: id.actor };
    next();
  });
  app.use(execution, errorHandler);
  const server = app.listen(0);
  await once(server, 'listening');
  try {
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/driver/trips/${id.trip}/load-events`;
    const body = {
      kind: 'LOAD',
      consignmentId: id.cargo,
      evidenceId: id.evidence,
      actualWeightKg: 1020,
      actualPackageCount: 20,
      items: [{ orderItemId: id.item, actualQuantity: 1000 }],
      correction: {
        eventId: id.event,
        expectedRevision: 0,
        reason: 'Correct accidental item entry',
      },
    };
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    expect(res.status, JSON.stringify(json)).toBe(201);
    expect(json.data).toMatchObject({
      status: 'RECORDED',
      correction_revision: 1,
      can_correct: true,
      weightAssessment: { firstMeasurementAccepted: true },
    });
    const stale = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    expect(stale.status).toBe(409);
    expect((await stale.json()).error.code).toBe('MEASUREMENT_CHANGED');
    const mismatch = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        ...body,
        items: [{ orderItemId: id.item, actualQuantity: 500 }],
        correction: {
          ...body.correction,
          expectedRevision: 1,
          reason: 'Record actual observed shortage',
        },
      }),
    });
    const mismatchJson = await mismatch.json();
    expect(mismatch.status, JSON.stringify(mismatchJson)).toBe(201);
    expect(mismatchJson.data.status).toBe('REVIEW_REQUIRED');
  } finally {
    server.close();
    await once(server, 'close');
  }
});

it('checks pickup capacity as the restricted Driver without granting vehicle edits', async () => {
  await db.query('set local role prayaan_api');
  const normal = await db.query(
    "select v.id from app.driver_assignments a join app.vehicles v on v.id=a.vehicle_id where a.trip_id=$1 and a.status='ACKNOWLEDGED'",
    [id.trip],
  );
  expect(normal.rowCount).toBe(1);
  const blockedLock = await db.query(
    "select v.id from app.driver_assignments a join app.vehicles v on v.id=a.vehicle_id where a.trip_id=$1 and a.status='ACKNOWLEDGED' for update of v",
    [id.trip],
  );
  expect(blockedLock.rowCount).toBe(0);
  await expect(
    requireFirstPickupCapacity(db, id.trip!, id.cargo!, 1020),
  ).resolves.toBeUndefined();
  expect(
    (
      await db.query(
        'update app.vehicles set payload_kg=1 where id=$1 returning id',
        [id.vehicle],
      )
    ).rowCount,
  ).toBe(0);
  expect(
    (
      await db.query('select * from app.lock_driver_pickup_vehicle($1,$2)', [
        id.trip,
        randomUUID(),
      ])
    ).rowCount,
  ).toBe(0);
  await db.query("select set_config('app.actor_user_id',$1,true)", [
    randomUUID(),
  ]);
  expect(
    (
      await db.query('select * from app.lock_driver_pickup_vehicle($1,$2)', [
        id.trip,
        id.cargo,
      ])
    ).rowCount,
  ).toBe(0);
});
