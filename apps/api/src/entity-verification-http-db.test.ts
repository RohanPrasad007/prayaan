import { randomUUID } from 'node:crypto';
import express from 'express';
import sharp from 'sharp';
import { afterAll, expect, it } from 'vitest';
import { config } from './config.js';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import platform from './routes/platform.js';
import fleet from './routes/fleet.js';
import driverKyc from './routes/driver-kyc.js';
import documents from './routes/documents.js';
import { storage } from './storage.js';
import {
  assertIsolatedAdminFixture,
  isolatedFixtureRoster,
} from './isolated-admin-fixture.js';

assertIsolatedAdminFixture();

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});
it('requires independent Admin decisions, current private evidence, audit, revision and replay safety', async () => {
  const users = Array.from({ length: 4 }, () => randomUUID());
  const [submitter, reviewer, driverUser, outsider] = users;
  const business = randomUUID(),
    vehicle = randomUUID(),
    driver = randomUUID();
  const docIds = Array.from({ length: 6 }, () => randomUUID());
  const paths = docIds.map((id) => `entity-verification-test/${id}.png`);
  const vehicleBucket = storage(config.FLEET_DOCUMENT_BUCKET),
    driverBucket = storage();
  const file = await sharp({
    create: { width: 8, height: 8, channels: 3, background: '#426384' },
  })
    .png()
    .toBuffer();
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const user = users[Number(request.header('x-test-actor') ?? 0)]!;
    actorContext.run(user, () => {
      (request as AuthedRequest).actor = {
        userId: user,
        email: `${user}@example.invalid`,
        sessionId: randomUUID(),
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(platform, fleet, driverKyc, documents, errorHandler);
  const server = app.listen(0),
    address = server.address();
  if (!address || typeof address === 'string') throw new Error('No port');
  const call = (
    path: string,
    actor = 1,
    body?: object,
    key: string = randomUUID(),
    method = body ? 'POST' : 'GET',
  ) =>
    fetch(`http://127.0.0.1:${address.port}${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-test-actor': String(actor),
        ...(method === 'GET' ? {} : { 'idempotency-key': key }),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  const subject = `/platform/verifications/VEHICLE/${vehicle}`;
  try {
    for (const user of users)
      await adminPool.query(
        'insert into better_auth."user"(id,name,email,"emailVerified") values($1,\'Entity HTTP fixture\',$2,true)',
        [user, `${user}@example.invalid`],
      );
    await isolatedFixtureRoster(
      adminPool,
      [`${submitter}@example.invalid`, `${reviewer}@example.invalid`],
      ['ADMIN', 'ADMIN'],
    );
    await adminPool.query(
      "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,'Entity HTTP fixture','FLEET_OWNER',$3)",
      [business, `ENTITY-${business}`, submitter],
    );
    await adminPool.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
      [business, submitter],
    );
    await adminPool.query(
      "insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity,verification_status) values($1,$2,$3,$4,'OPEN',1000,10,10,'PENDING')",
      [
        vehicle,
        `ENTITY-${vehicle}`,
        business,
        `GJ01${vehicle.replaceAll('-', '').slice(0, 7).toUpperCase()}`,
      ],
    );
    await adminPool.query(
      "insert into app.drivers(id,public_ref,owner_business_id,full_name,phone_e164,auth_user_id,status,kyc_status,kyc_submitted_at) values($1,$2,$3,'Entity Driver',$4,$5,'ACTIVE','SUBMITTED',now())",
      [
        driver,
        `ENTITY-${driver}`,
        business,
        `+91${Date.now().toString().slice(-10)}`,
        driverUser,
      ],
    );
    expect((await call('/platform/verifications', 3)).status).toBe(403);
    expect((await call(subject, 3)).status).toBe(403);
    const initial = await call(subject);
    expect(initial.status, await initial.clone().text()).toBe(200);
    expect((await initial.json()).data).toMatchObject({
      canApprove: false,
      revision: 0,
      officialVerification: false,
    });
    const input = {
      decision: 'APPROVE',
      reason: 'Independent document checks completed',
      expectedRevision: 0,
    };
    expect((await call(subject, 1, input)).status).toBe(409);
    expect((await call(subject, 1, input, 'not-a-uuid')).status).toBe(400);
    expect((await call(subject, 1, { ...input, reason: 'x' })).status).toBe(
      400,
    );
    const types = [
      'REGISTRATION_CERTIFICATE',
      'FITNESS_CERTIFICATE',
      'INSURANCE_POLICY',
      'POLLUTION_UNDER_CONTROL',
      'AADHAAR_FRONT',
      'DRIVING_LICENSE',
    ];
    for (let i = 0; i < 6; i++) {
      const id = docIds[i]!,
        path = paths[i]!;
      if (i < 4)
        await adminPool.query(
          "insert into app.vehicle_documents(id,vehicle_id,owner_business_id,document_type,file_name,storage_path,mime_type,file_size_bytes,status,uploaded_at,valid_until,uploaded_by_auth_user_id) values($1,$2,$3,$4,'fixture.png',$5,'image/png',$6,'PENDING_REVIEW',now(),current_date+30,$7)",
          [id, vehicle, business, types[i], path, file.length, submitter],
        );
      else
        await adminPool.query(
          "insert into app.driver_kyc_assets(id,driver_id,document_type,storage_path,mime_type,max_bytes,status,submitted_at) values($1,$2,$3,$4,'image/png',$5,'READY',now())",
          [id, driver, types[i], path, file.length],
        );
      expect(
        (
          await (i < 4 ? vehicleBucket : driverBucket).upload(path, file, {
            contentType: 'image/png',
          })
        ).error,
      ).toBeNull();
      await adminPool.query(
        `insert into app.manual_document_reviews(${i < 4 ? 'vehicle_document_id' : 'driver_asset_id'},decision,checks_performed,reason,expires_on,reviewer_user_id) values($1,'MANUALLY_REVIEWED',array['Legibility checked'],'Controlled fixture review',current_date+5,$2)`,
        [id, reviewer],
      );
    }
    const ready = await call(subject);
    expect((await ready.json()).data.canApprove).toBe(true);
    expect((await call(subject, 0, input)).status).toBe(409); // own submission cannot approve
    expect((await vehicleBucket.remove([paths[0]!])).error).toBeNull();
    expect((await call(subject, 1, input)).status).toBe(409);
    expect(
      (
        await vehicleBucket.upload(paths[0]!, file, {
          contentType: 'image/png',
        })
      ).error,
    ).toBeNull();
    const key: string = randomUUID(),
      approval = await call(subject, 1, input, key);
    expect(approval.status, await approval.clone().text()).toBe(200);
    const receipt = (await approval.json()).data;
    expect(receipt).toMatchObject({
      status: 'VERIFIED',
      revision: 1,
      officialVerification: false,
    });
    const replay = await call(subject, 1, input, key);
    expect(replay.status, await replay.clone().text()).toBe(200);
    expect((await replay.json()).data).toEqual(receipt);
    expect(
      (await call(subject, 1, { ...input, decision: 'REJECT' })).status,
    ).toBe(409);
    const audit = await adminPool.query(
      'select action,reason from app.platform_audit where id=$1',
      [receipt.auditId],
    );
    expect(audit.rows[0]).toMatchObject({
      action: 'ENTITY_VERIFICATION_APPROVE',
      reason: input.reason,
    });
    const driverPath = `/platform/verifications/DRIVER/${driver}`;
    const driverApprove = await call(driverPath, 1, input);
    expect(driverApprove.status, await driverApprove.clone().text()).toBe(200);
    expect((await driverApprove.json()).data.status).toBe('APPROVED');
    const readiness = await adminPool.query(
      'select app.manual_vehicle_documents_current($1) as vehicle,app.manual_driver_documents_current($2) as driver',
      [vehicle, driver],
    );
    expect(readiness.rows[0]).toEqual({ vehicle: true, driver: true });
    // New negative review invalidates entity approval in the same runtime transaction.
    await actorContext.run(reviewer!, () =>
      pool.query(
        "insert into app.manual_document_reviews(vehicle_document_id,decision,checks_performed,reason,reviewer_user_id) values($1,'REJECTED',array['Mismatch checked'],'Controlled rejection fixture',$2)",
        [docIds[0], reviewer],
      ),
    );
    expect(
      (
        await adminPool.query(
          'select verification_status,verification_revision from app.vehicles where id=$1',
          [vehicle],
        )
      ).rows[0],
    ).toEqual({ verification_status: 'REJECTED', verification_revision: 2 });
    expect(
      (await call(subject, 1, { ...input, expectedRevision: 2 })).status,
    ).toBe(409);
    // Replacing an already reviewed document resets entity approval and increments revision.
    await actorContext.run(submitter!, () =>
      pool.query(
        "insert into app.vehicle_documents(vehicle_id,owner_business_id,document_type,file_name,storage_path,mime_type,file_size_bytes,uploaded_by_auth_user_id,valid_until) values($1,$2,'FITNESS_CERTIFICATE','replacement.png',$3,'image/png',$4,$5,current_date+30)",
        [
          vehicle,
          business,
          `entity-verification-test/${randomUUID()}.png`,
          file.length,
          submitter,
        ],
      ),
    );
    expect(
      (
        await adminPool.query(
          'select verification_status,verification_revision from app.vehicles where id=$1',
          [vehicle],
        )
      ).rows[0],
    ).toEqual({ verification_status: 'PENDING', verification_revision: 3 });
    for (const path of [
      `/vehicles/${vehicle}/demo-verification`,
      `/drivers/${driver}/demo-kyc`,
      '/driver/demo-kyc-approve',
    ])
      expect((await call(path, 3, {})).status).toBe(410);
    expect(
      (
        await call(
          `/documents/${docIds[0]}/verification`,
          3,
          { status: 'VERIFIED' },
          randomUUID(),
          'PATCH',
        )
      ).status,
    ).toBe(410);
    const rejected = await call(subject, 1, {
      decision: 'REJECT',
      reason: 'Missing updated independent review',
      expectedRevision: 3,
    });
    expect(rejected.status, await rejected.clone().text()).toBe(200);
    expect((await rejected.json()).data.status).toBe('REJECTED');
    const concurrent = await Promise.all([
      call(subject, 1, {
        decision: 'REJECT',
        reason: 'Concurrent independent decision one',
        expectedRevision: 4,
      }),
      call(subject, 1, {
        decision: 'REJECT',
        reason: 'Concurrent independent decision two',
        expectedRevision: 4,
      }),
    ]);
    expect(concurrent.map((response) => response.status).sort()).toEqual([
      200, 409,
    ]);
    expect(
      (
        await adminPool.query(
          'select verification_revision from app.vehicles where id=$1',
          [vehicle],
        )
      ).rows[0].verification_revision,
    ).toBe(5);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await Promise.all([
      vehicleBucket.remove(paths.slice(0, 4)),
      driverBucket.remove(paths.slice(4)),
    ]);
    await adminPool.query(
      'delete from app.platform_audit where actor_user_id=any($1::text[])',
      [users],
    );
    await adminPool.query(
      'delete from app.idempotency_records where actor_user_id=any($1::text[])',
      [users],
    );
    await adminPool.query(
      'delete from app.manual_document_reviews where vehicle_document_id=any($1::uuid[]) or driver_asset_id=any($1::uuid[])',
      [docIds],
    );
    await adminPool.query(
      'delete from app.vehicle_documents where vehicle_id=$1',
      [vehicle],
    );
    await adminPool.query(
      'delete from app.driver_kyc_assets where driver_id=$1',
      [driver],
    );
    await adminPool.query('delete from app.drivers where id=$1', [driver]);
    await adminPool.query('delete from app.vehicles where id=$1', [vehicle]);
    await adminPool.query(
      'delete from app.business_memberships where business_id=$1',
      [business],
    );
    await adminPool.query('delete from app.businesses where id=$1', [business]);
    await adminPool.query(
      'delete from app.platform_admin_roster where email=any($1::text[])',
      [users.map((id) => `${id}@example.invalid`)],
    );
    await adminPool.query(
      'delete from better_auth."user" where id=any($1::text[])',
      [users],
    );
  }
}, 120_000);
