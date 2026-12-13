import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { config } from './config.js';
const q = new pg.Client({ connectionString: config.DATABASE_URL });
beforeAll(async () => {
  await q.connect();
});
afterAll(async () => {
  await q.end();
});
async function fixture() {
  const user = randomUUID(),
    fleet = randomUUID(),
    driver = randomUUID(),
    vehicle = randomUUID(),
    trip = randomUUID(),
    assignment = randomUUID();
  await q.query('begin');
  await q.query(
    'insert into better_auth."user"(id,name,email) values($1,\'Release fixture\',$2)',
    [user, `${user}@example.test`],
  );
  await q.query(
    "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,'Release fixture','FLEET_OWNER',$3)",
    [fleet, `TEST-${fleet}`, user],
  );
  await q.query(
    "insert into app.drivers(id,public_ref,owner_business_id,full_name,phone_e164,status) values($1,$2,$3,'Release fixture',$4,'ACTIVE')",
    [
      driver,
      `TEST-${driver}`,
      fleet,
      `+91${BigInt('0x' + driver.replaceAll('-', '').slice(0, 12))
        .toString()
        .padStart(10, '0')}`,
    ],
  );
  await q.query(
    "insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity) values($1,$2,$3,$4,'OPEN',10000,40,100)",
    [vehicle, `TEST-${vehicle}`, fleet, `TEST-${vehicle}`],
  );
  await q.query(
    "insert into app.trips(id,public_ref,owner_business_id,status,planned_start_at,planned_end_at) values($1,$2,$3,'IN_PROGRESS',now(),now()+interval '1 day')",
    [trip, `TEST-${trip}`, fleet],
  );
  await q.query(
    "insert into app.driver_assignments(id,trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,assigned_by) values($1,$2,$3,$4,'ACKNOWLEDGED',now()+interval '1 hour',$5)",
    [assignment, trip, driver, vehicle, user],
  );
  await q.query("update app.drivers set duty_status='on_trip' where id=$1", [
    driver,
  ]);
  await q.query(
    "insert into app.resource_reservations(assignment_id,resource_kind,resource_id,during) values($1,'DRIVER',$2,tstzrange(now(),now()+interval '1 day'))",
    [assignment, driver],
  );
  return { user, fleet, driver, vehicle, trip, assignment };
}
it('cleans terminal assignment under a caller unable to write Driver rows, atomically and once', async () => {
  const f = await fixture();
  try {
    await q.query("update app.trips set status='DELIVERED' where id=$1", [
      f.trip,
    ]);
    // A deliberately restricted isolated role reproduces zero Driver visibility.
    await q.query('create role driver_release_fixture nologin');
    await q.query('grant usage on schema app to driver_release_fixture');
    await q.query(
      'grant select,update on app.driver_assignments to driver_release_fixture',
    );
    await q.query('grant select on app.drivers to driver_release_fixture');
    await q.query(
      'create policy release_fixture_assignment on app.driver_assignments to driver_release_fixture using(true) with check(true)',
    );
    await q.query('set local role driver_release_fixture');
    expect(
      (await q.query('select id from app.drivers where id=$1', [f.driver]))
        .rowCount,
    ).toBe(0);
    await q.query(
      "update app.driver_assignments set status='COMPLETED' where id=$1",
      [f.assignment],
    );
    await q.query('reset role');
    expect(
      (
        await q.query('select duty_status from app.drivers where id=$1', [
          f.driver,
        ])
      ).rows[0].duty_status,
    ).toBe('on_duty');
    expect(
      (
        await q.query(
          'select active from app.resource_reservations where assignment_id=$1',
          [f.assignment],
        )
      ).rows[0].active,
    ).toBe(false);
    expect(
      (
        await q.query(
          'select app.release_completed_assignment($1) as released',
          [f.assignment],
        )
      ).rows[0].released,
    ).toBe(false);
    expect(
      (
        await q.query(
          "select count(*)::int as n from app.trip_events where trip_id=$1 and kind='DRIVER_DUTY_RELEASED'",
          [f.trip],
        )
      ).rows[0].n,
    ).toBe(1);
    expect(
      (
        await q.query(
          "select has_function_privilege('prayaan_api','app.release_completed_assignment(uuid)','execute') as allowed",
        )
      ).rows[0].allowed,
    ).toBe(false);
  } finally {
    await q.query('rollback');
  }
});
it('does not release an active trip or an acknowledged assignment', async () => {
  const f = await fixture();
  try {
    expect(
      (
        await q.query(
          'select app.release_completed_assignment($1) as released',
          [f.assignment],
        )
      ).rows[0].released,
    ).toBe(false);
    await q.query("update app.trips set status='DELIVERED' where id=$1", [
      f.trip,
    ]);
    expect(
      (
        await q.query(
          'select app.release_completed_assignment($1) as released',
          [f.assignment],
        )
      ).rows[0].released,
    ).toBe(false);
    expect(
      (
        await q.query('select duty_status from app.drivers where id=$1', [
          f.driver,
        ])
      ).rows[0].duty_status,
    ).toBe('on_trip');
  } finally {
    await q.query('rollback');
  }
});
it('retains busy duty when another assignment is pending', async () => {
  const f = await fixture();
  try {
    const other = randomUUID();
    await q.query(
      "insert into app.trips(id,public_ref,owner_business_id,status,planned_start_at,planned_end_at) values($1,$2,$3,'PLANNED',now()+interval '2 days',now()+interval '3 days')",
      [other, `TEST-${other}`, f.fleet],
    );
    await q.query(
      "insert into app.driver_assignments(trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,assigned_by) values($1,$2,$3,'PENDING_ACK',now()+interval '1 hour',$4)",
      [other, f.driver, f.vehicle, f.user],
    );
    await q.query("update app.trips set status='DELIVERED' where id=$1", [
      f.trip,
    ]);
    await q.query(
      "update app.driver_assignments set status='COMPLETED' where id=$1",
      [f.assignment],
    );
    expect(
      (
        await q.query('select duty_status from app.drivers where id=$1', [
          f.driver,
        ])
      ).rows[0].duty_status,
    ).toBe('on_trip');
  } finally {
    await q.query('rollback');
  }
});

it('repairs an older completed assignment only after its trip is delivered', async () => {
  const f = await fixture();
  try {
    await q.query(
      "update app.driver_assignments set status='COMPLETED' where id=$1",
      [f.assignment],
    );
    expect(
      (
        await q.query(
          'select app.release_completed_assignment($1) as released',
          [f.assignment],
        )
      ).rows[0].released,
    ).toBe(false);
    await q.query("update app.trips set status='DELIVERED' where id=$1", [
      f.trip,
    ]);
    expect(
      (
        await q.query(
          'select app.release_completed_assignment($1) as released',
          [f.assignment],
        )
      ).rows[0].released,
    ).toBe(true);
    expect(
      (
        await q.query('select duty_status from app.drivers where id=$1', [
          f.driver,
        ])
      ).rows[0].duty_status,
    ).toBe('on_duty');
  } finally {
    await q.query('rollback');
  }
});
