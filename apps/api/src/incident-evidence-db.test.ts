import { randomUUID } from 'node:crypto';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { config } from './config.js';

const target = new URL(config.DATABASE_URL);
const loopbackDatabase = ['localhost', '127.0.0.1', '[::1]'].includes(target.hostname);

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it.skipIf(!loopbackDatabase)('links only the reporting driver’s incident photos from the same trip', async () => {
  const owner = randomUUID();
  const driver = randomUUID();
  const outsider = randomUUID();
  const business = randomUUID();
  const driverId = randomUUID();
  const vehicle = randomUUID();
  const trip = randomUUID();
  const otherTrip = randomUUID();
  const incident = randomUUID();
  const otherIncident = randomUUID();
  const photo = randomUUID();
  const nonIncidentPhoto = randomUUID();
  const media = randomUUID();
  const otherMedia = randomUUID();
  try {
    for (const [id, name] of [
      [owner, 'Owner'],
      [driver, 'Driver'],
      [outsider, 'Outsider'],
    ]) {
      await adminPool.query(
        'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
        [id, name, `${id}@example.test`],
      );
    }
    await adminPool.query(
      `insert into app.businesses (id,public_ref,name,kind,created_by)
       values ($1,$2,'Incident test fleet','FLEET_OWNER',$3)`,
      [business, `INC-${business}`, owner],
    );
    await adminPool.query(
      `insert into app.business_memberships (business_id,auth_user_id,role)
       values ($1,$2,'OWNER')`,
      [business, owner],
    );
    await adminPool.query(
      `insert into app.drivers (id,public_ref,owner_business_id,auth_user_id,full_name,phone_e164,status)
       values ($1,$2,$3,$4,'Incident driver',$5,'ACTIVE')`,
      [
        driverId,
        `DRV-${driverId}`,
        business,
        driver,
        `+919${String(Math.floor(Math.random() * 900000000) + 100000000)}`,
      ],
    );
    await adminPool.query(
      `insert into app.vehicles (id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity)
       values ($1,$2,$3,$4,'CLOSED',1000,10,100)`,
      [vehicle, `VEH-${vehicle}`, business, `TEST-${vehicle}`],
    );
    for (const id of [trip, otherTrip]) {
      await adminPool.query(
        `insert into app.trips (id,public_ref,owner_business_id,status,planned_start_at,planned_end_at)
         values ($1,$2,$3,'IN_PROGRESS',now()-interval '1 hour',now()+interval '1 hour')`,
        [id, `TRP-${id}`, business],
      );
    }
    await adminPool.query(
      `insert into app.driver_assignments (trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,acknowledged_at,assigned_by)
       values ($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 hour',now(),$4)`,
      [trip, driverId, vehicle, owner],
    );
    for (const [id, path] of [
      [media, `tests/incidents/${media}.jpg`],
      [otherMedia, `tests/incidents/${otherMedia}.jpg`],
    ]) {
      await adminPool.query(
        `insert into app.media_assets (id,trip_id,driver_id,storage_path,mime_type,max_bytes,status,verified_at)
         values ($1,$2,$3,$4,'image/jpeg',1024,'READY',now())`,
        [id, trip, driverId, path],
      );
    }
    for (const [id, mediaId, kind] of [
      [photo, media, 'INCIDENT'],
      [nonIncidentPhoto, otherMedia, 'LOADING'],
    ]) {
      await adminPool.query(
        `insert into app.evidence_records (id,trip_id,driver_id,kind,storage_path,media_asset_id)
         values ($1,$2,$3,$4,$5,$6)`,
        [id, trip, driverId, kind, `tests/incidents/${mediaId}.jpg`, mediaId],
      );
    }
    await adminPool.query(
      `insert into app.incidents (id,trip_id,reported_by,category,description)
       values ($1,$2,$3,'BREAKDOWN','Engine stopped on the highway'),
              ($4,$5,$3,'BREAKDOWN','Another trip incident')`,
      [incident, trip, driver, otherIncident, otherTrip],
    );

    await actorContext.run(driver, () =>
      pool.query(
        `insert into app.incident_evidence (incident_id,evidence_id,trip_id,reported_by,driver_id)
       values ($1,$2,$3,$4,$5)`,
        [incident, photo, trip, driver, driverId],
      ),
    );
    const ownerRows = await actorContext.run(owner, () =>
      pool.query(
        'select evidence_id from app.incident_evidence where incident_id=$1',
        [incident],
      ),
    );
    expect(ownerRows.rows.map((row) => row.evidence_id)).toEqual([photo]);
    const outsiderRows = await actorContext.run(outsider, () =>
      pool.query(
        'select evidence_id from app.incident_evidence where incident_id=$1',
        [incident],
      ),
    );
    expect(outsiderRows.rows).toEqual([]);
    await adminPool.query(
      'delete from app.incident_evidence where incident_id=$1',
      [incident],
    );
    await expect(
      adminPool.query(
        `insert into app.incident_evidence (incident_id,evidence_id,trip_id,reported_by,driver_id)
       values ($1,$2,$3,$4,$5)`,
        [otherIncident, photo, otherTrip, driver, driverId],
      ),
    ).rejects.toThrow();
    await expect(
      adminPool.query(
        `insert into app.incident_evidence (incident_id,evidence_id,trip_id,reported_by,driver_id)
       values ($1,$2,$3,$4,$5)`,
        [incident, nonIncidentPhoto, trip, driver, driverId],
      ),
    ).rejects.toThrow();
    await expect(
      adminPool.query(
        `insert into app.incident_evidence (incident_id,evidence_id,trip_id,reported_by,driver_id)
       values ($1,$2,$3,$4,$5)`,
        [incident, photo, trip, driver, randomUUID()],
      ),
    ).rejects.toThrow();
    await expect(
      actorContext.run(outsider, () =>
        pool.query(
          `insert into app.incident_evidence (incident_id,evidence_id,trip_id,reported_by,driver_id)
       values ($1,$2,$3,$4,$5)`,
          [incident, photo, trip, driver, driverId],
        ),
      ),
    ).rejects.toThrow();
  } finally {
    await adminPool.query(
      'delete from app.incident_evidence where incident_id = any($1::uuid[])',
      [[incident, otherIncident]],
    );
    await adminPool.query(
      'delete from app.incidents where id = any($1::uuid[])',
      [[incident, otherIncident]],
    );
    await adminPool.query(
      'delete from app.evidence_records where id = any($1::uuid[])',
      [[photo, nonIncidentPhoto]],
    );
    await adminPool.query(
      'delete from app.media_assets where id = any($1::uuid[])',
      [[media, otherMedia]],
    );
    await adminPool.query(
      'delete from app.driver_assignments where trip_id=$1',
      [trip],
    );
    await adminPool.query('delete from app.trips where id = any($1::uuid[])', [
      [trip, otherTrip],
    ]);
    await adminPool.query('delete from app.vehicles where id=$1', [vehicle]);
    await adminPool.query('delete from app.drivers where id=$1', [driverId]);
    await adminPool.query(
      'delete from app.business_memberships where business_id=$1',
      [business],
    );
    await adminPool.query('delete from app.businesses where id=$1', [business]);
    await adminPool.query(
      'delete from better_auth."user" where id = any($1::text[])',
      [[owner, driver, outsider]],
    );
  }
}, 30_000);
