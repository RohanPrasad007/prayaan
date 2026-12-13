import { randomUUID } from 'node:crypto';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool, transaction } from './db.js';
import { VEHICLE_FIT_PREVIEW_SQL } from './transport-static-fit.js';
import { assertVehicleWindowFree } from './vehicle-schedule.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('reads planned window conflicts through the restricted Fleet role only', async () => {
  const owner = randomUUID();
  const business = randomUUID();
  const vehicle = randomUUID();
  const driver = randomUUID();
  const trip = randomUUID();
  const assignment = randomUUID();
  const start = '2026-12-10T10:00:00+05:30';
  const end = '2026-12-10T18:00:00+05:30';
  try {
    await adminPool.query(
      'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
      [owner, 'Fleet window test', `${owner}@example.test`],
    );
    await adminPool.query(
      `insert into app.businesses(id,public_ref,name,kind,created_by)
       values ($1,$2,'Fleet window test','FLEET_OWNER',$3)`,
      [business, `FIT-${business}`, owner],
    );
    await adminPool.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values ($1,$2,'OWNER')",
      [business, owner],
    );
    await adminPool.query(
      "insert into app.business_capabilities(business_id,capability) values ($1,'FLEET_OPERATOR')",
      [business],
    );
    await adminPool.query(
      `insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity)
       values ($1,$2,$3,$4,'OPEN',1000,10,10)`,
      [
        vehicle,
        `FIT-VEH-${vehicle}`,
        business,
        `RJ14${vehicle.replaceAll('-', '').slice(0, 8).toUpperCase()}`,
      ],
    );
    await adminPool.query(
      `insert into app.trips(id,public_ref,owner_business_id,planned_vehicle_id,planned_start_at,planned_end_at)
       values ($1,$2,$3,$4,$5,$6)`,
      [trip, `FIT-TRIP-${trip}`, business, vehicle, start, end],
    );
    await adminPool.query(
      `insert into app.drivers(id,public_ref,owner_business_id,full_name,phone_e164)
       values ($1,$2,$3,'Fit window driver',$4)`,
      [
        driver,
        `FIT-DRIVER-${driver}`,
        business,
        `+91${driver.replaceAll('-', '').slice(0, 10).replace(/[a-f]/gi, '1')}`,
      ],
    );
    await adminPool.query(
      `insert into app.driver_assignments(id,trip_id,driver_id,vehicle_id,acknowledgement_due_at,assigned_by)
       values ($1,$2,$3,$4,now()+interval '1 hour',$5)`,
      [assignment, trip, driver, vehicle, owner],
    );
    await adminPool.query(
      `insert into app.resource_reservations(assignment_id,resource_kind,resource_id,during)
       values ($1,'VEHICLE',$2,tstzrange($3,$4,'[)'))`,
      [assignment, vehicle, start, end],
    );
    const overlap = await actorContext.run(owner, () =>
      pool.query(VEHICLE_FIT_PREVIEW_SQL, [business, start, end]),
    );
    expect(overlap.rows.find((row) => row.id === vehicle)).toMatchObject({
      reserved_in_window: true,
      planned_window_conflict: true,
    });
    await expect(actorContext.run(owner, () => transaction((client) =>
      assertVehicleWindowFree(client, { vehicleId: vehicle, startAt: start, endAt: end,
        excludeTripId: trip }),
    ))).rejects.toMatchObject({ code: 'VEHICLE_WINDOW_CONFLICT' });
    await actorContext.run(owner, () => transaction((client) =>
      assertVehicleWindowFree(client, { vehicleId: vehicle,
        startAt: '2026-12-11T10:00:00+05:30',
        endAt: '2026-12-11T18:00:00+05:30' }),
    ));
    const free = await actorContext.run(owner, () =>
      pool.query(VEHICLE_FIT_PREVIEW_SQL, [
        business,
        '2026-12-11T10:00:00+05:30',
        '2026-12-11T18:00:00+05:30',
      ]),
    );
    expect(free.rows.find((row) => row.id === vehicle)).toMatchObject({
      reserved_in_window: false,
      planned_window_conflict: false,
    });
    const noWindow = await actorContext.run(owner, () =>
      pool.query(VEHICLE_FIT_PREVIEW_SQL, [business, null, null]),
    );
    expect(noWindow.rows.find((row) => row.id === vehicle)).toMatchObject({
      reserved_in_window: null,
      planned_window_conflict: null,
    });
    const outsider = await actorContext.run(randomUUID(), () =>
      pool.query(VEHICLE_FIT_PREVIEW_SQL, [business, start, end]),
    );
    expect(outsider.rows.some((row) => row.id === vehicle)).toBe(false);
  } finally {
    await adminPool.query(
      'delete from app.resource_reservations where assignment_id=$1',
      [assignment],
    );
    await adminPool.query('delete from app.driver_assignments where id=$1', [
      assignment,
    ]);
    await adminPool.query('delete from app.trips where id=$1', [trip]);
    await adminPool.query('delete from app.drivers where id=$1', [driver]);
    await adminPool.query('delete from app.vehicles where id=$1', [vehicle]);
    await adminPool.query(
      'delete from app.business_capabilities where business_id=$1',
      [business],
    );
    await adminPool.query(
      'delete from app.business_memberships where business_id=$1',
      [business],
    );
    await adminPool.query('delete from app.businesses where id=$1', [business]);
    await adminPool.query('delete from better_auth."user" where id=$1', [
      owner,
    ]);
  }
});
