import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { expect, it } from 'vitest';
import { config } from './config.js';
import {
  assertIsolatedAdminFixture,
  isolatedFixtureRoster,
} from './isolated-admin-fixture.js';

assertIsolatedAdminFixture();

const migration = readFileSync(
  fileURLToPath(
    new URL(
      '../../../infra/database/migrations/20261207013450_manual_document_reviews.sql',
      import.meta.url,
    ),
  ),
  'utf8',
);

it('installs private staff review records and fail-closed readiness checks', async () => {
  const client = new pg.Client({ connectionString: config.DATABASE_URL });
  await client.connect();
  try {
    await client.query('begin');
    const installed = await client.query(
      "select to_regprocedure('app.manual_trip_documents_ready(uuid)') is not null as present",
    );
    if (!installed.rows[0].present) await client.query(migration);
    const unknown = randomUUID();
    const results = await client.query(
      `select app.manual_driver_ready($1) as driver,
        app.manual_vehicle_ready($1) as vehicle,
        app.manual_trip_documents_ready($1) as trip`,
      [unknown],
    );
    expect(results.rows[0]).toEqual({
      driver: false,
      vehicle: false,
      trip: false,
    });
    const permissions = await client.query(
      `select has_table_privilege('prayaan_api','app.manual_document_reviews','SELECT') as can_read,
        has_table_privilege('prayaan_api','app.manual_document_reviews','INSERT') as can_insert,
        has_table_privilege('prayaan_api','app.manual_document_reviews','UPDATE') as can_update,
        has_table_privilege('prayaan_api','app.manual_document_reviews','DELETE') as can_delete`,
    );
    expect(permissions.rows[0]).toEqual({
      can_read: true,
      can_insert: true,
      can_update: false,
      can_delete: false,
    });
  } finally {
    await client.query('rollback');
    await client.end();
  }
}, 30_000);

it('requires the latest manual decisions for every driver and vehicle document', async () => {
  const client = new pg.Client({ connectionString: config.DATABASE_URL });
  const [owner, driverUser, reviewer] = [
    randomUUID(),
    randomUUID(),
    randomUUID(),
  ];
  const business = randomUUID(),
    driver = randomUUID(),
    vehicle = randomUUID(),
    trip = randomUUID();
  const assets = [randomUUID(), randomUUID()];
  const vehicleDocs = Array.from({ length: 4 }, () => randomUUID());
  await client.connect();
  try {
    await client.query('begin');
    const installed = await client.query(
      "select to_regprocedure('app.manual_trip_documents_ready(uuid)') is not null as present",
    );
    if (!installed.rows[0].present) await client.query(migration);
    await client.query('grant prayaan_api to current_user');
    for (const user of [owner, driverUser, reviewer])
      await client.query(
        'insert into better_auth."user"(id,name,email,"emailVerified") values ($1,$2,$3,true)',
        [user, 'Manual review test', `${user}@example.invalid`],
      );
    await isolatedFixtureRoster(
      client,
      [`${reviewer}@example.invalid`],
      ['ADMIN'],
    );
    await client.query(
      "insert into app.businesses(id,public_ref,name,kind,created_by) values ($1,$2,'Manual review test','FLEET_OWNER',$3)",
      [business, `MANUAL-${business}`, owner],
    );
    await client.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values ($1,$2,'OWNER')",
      [business, owner],
    );
    await client.query(
      `insert into app.drivers(id,public_ref,owner_business_id,auth_user_id,full_name,phone_e164,status,kyc_status)
       values ($1,$2,$3,$4,'Manual driver',$5,'ACTIVE','SUBMITTED')`,
      [
        driver,
        `MANUAL-DRIVER-${driver}`,
        business,
        driverUser,
        `+91${driver.replaceAll('-', '').slice(0, 10).replace(/[a-f]/g, '1')}`,
      ],
    );
    await client.query(
      `insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity)
       values ($1,$2,$3,$4,'OPEN',1000,10,10)`,
      [
        vehicle,
        `MANUAL-VEHICLE-${vehicle}`,
        business,
        `GJ01${vehicle.replaceAll('-', '').slice(0, 7).toUpperCase()}`,
      ],
    );
    for (const [index, id] of assets.entries())
      await client.query(
        `insert into app.driver_kyc_assets(id,driver_id,document_type,storage_path,mime_type,max_bytes,status,submitted_at)
         values ($1,$2,$3,$4,'image/png',100,'READY',now())`,
        [
          id,
          driver,
          index === 0 ? 'AADHAAR_FRONT' : 'DRIVING_LICENSE',
          `manual-test/${id}`,
        ],
      );
    const types = [
      'REGISTRATION_CERTIFICATE',
      'FITNESS_CERTIFICATE',
      'INSURANCE_POLICY',
      'POLLUTION_UNDER_CONTROL',
    ];
    for (const [index, id] of vehicleDocs.entries())
      await client.query(
        `insert into app.vehicle_documents(id,vehicle_id,owner_business_id,document_type,file_name,
          storage_path,mime_type,file_size_bytes,status,uploaded_at,valid_until,uploaded_by_auth_user_id)
         values ($1,$2,$3,$4,'test.png',$5,'image/png',100,'PENDING_REVIEW',now(),current_date+30,$6)`,
        [id, vehicle, business, types[index], `manual-test/${id}`, owner],
      );
    await client.query(
      `insert into app.trips(id,public_ref,owner_business_id,planned_vehicle_id,planned_start_at,planned_end_at)
       values ($1,$2,$3,$4,now()+interval '1 day',now()+interval '2 days')`,
      [trip, `MANUAL-TRIP-${trip}`, business, vehicle],
    );
    await client.query(
      `insert into app.driver_assignments(trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,assigned_by)
       values ($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 hour',$4)`,
      [trip, driver, vehicle, owner],
    );
    const check = async (actor: string) => {
      await client.query('set local role prayaan_api');
      await client.query("select set_config('app.actor_user_id',$1,true)", [
        actor,
      ]);
      const result = await client.query(
        `select app.manual_driver_ready($1) as driver,
          app.manual_vehicle_ready($2) as vehicle,
          app.manual_trip_documents_ready($3) as trip`,
        [driver, vehicle, trip],
      );
      await client.query('reset role');
      return result.rows[0];
    };
    expect(await check(owner)).toEqual({
      driver: false,
      vehicle: false,
      trip: false,
    });
    await client.query('set local role prayaan_api');
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      reviewer,
    ]);
    for (const id of assets)
      await client.query(
        `insert into app.manual_document_reviews(driver_asset_id,decision,checks_performed,reason,expires_on,reviewer_user_id)
         values ($1,'MANUALLY_REVIEWED',array['Image legible','Fields compared'],'Reviewed supplied image',current_date+7,$2)`,
        [id, reviewer],
      );
    for (const id of vehicleDocs)
      await client.query(
        `insert into app.manual_document_reviews(vehicle_document_id,decision,checks_performed,reason,expires_on,reviewer_user_id)
         values ($1,'MANUALLY_REVIEWED',array['Image legible','Fields compared'],'Reviewed supplied image',current_date+7,$2)`,
        [id, reviewer],
      );
    await client.query('reset role');
    expect(await check(owner)).toEqual({
      driver: false,
      vehicle: false,
      trip: false,
    });
    await client.query('set local role prayaan_api');
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      reviewer,
    ]);
    await client.query(
      "update app.drivers set kyc_status='APPROVED',verification_revision=verification_revision+1 where id=$1",
      [driver],
    );
    await client.query(
      "update app.vehicles set verification_status='VERIFIED',verification_revision=verification_revision+1 where id=$1",
      [vehicle],
    );
    await client.query('reset role');
    expect(await check(owner)).toEqual({
      driver: true,
      vehicle: true,
      trip: true,
    });
    await client.query('set local role prayaan_api');
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      reviewer,
    ]);
    await client.query(
      `insert into app.manual_document_reviews(vehicle_document_id,decision,checks_performed,reason,reviewer_user_id,created_at)
       values ($1,'SUSPECTED_FORGERY',array['Issuer mark mismatch'],'Suspected altered document',$2,now()+interval '1 second')`,
      [vehicleDocs[0], reviewer],
    );
    await client.query('reset role');
    expect(await check(owner)).toEqual({
      driver: true,
      vehicle: false,
      trip: false,
    });
  } finally {
    await client.query('rollback');
    await client.end();
  }
}, 30_000);
