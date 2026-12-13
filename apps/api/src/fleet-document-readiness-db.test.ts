import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import fleet from './routes/fleet.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('projects current independent readiness only to the owning Fleet business', async () => {
  const owner = randomUUID();
  const outsider = randomUUID();
  const business = randomUUID();
  const driver = randomUUID();
  const vehicle = randomUUID();
  const assets = [randomUUID(), randomUUID()];
  const documents = Array.from({ length: 4 }, () => randomUUID());
  const app = express();
  app.use((request, _response, next) => {
    const user =
      request.header('x-test-user') === 'outsider' ? outsider : owner;
    actorContext.run(user, () => {
      (request as AuthedRequest).actor = {
        userId: user,
        sessionId: randomUUID(),
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(fleet, errorHandler);
  const server = app.listen(0);
  try {
    for (const user of [owner, outsider])
      await adminPool.query(
        'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
        [user, 'Fleet readiness test', `${user}@example.test`],
      );
    await adminPool.query(
      "insert into app.businesses(id,public_ref,name,kind,created_by) values ($1,$2,'Fleet readiness test','FLEET_OWNER',$3)",
      [business, `FLEET-READY-${business}`, owner],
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
      `insert into app.drivers(id,public_ref,owner_business_id,auth_user_id,full_name,phone_e164,status,kyc_status)
       values ($1,$2,$3,$4,'Fleet readiness driver',$5,'ACTIVE','SUBMITTED')`,
      [
        driver,
        `READY-DRIVER-${driver}`,
        business,
        owner,
        `+91${driver.replace(/\D/g, '').slice(0, 10).padEnd(10, '1')}`,
      ],
    );
    await adminPool.query(
      `insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity)
       values ($1,$2,$3,$4,'OPEN',1000,10,10)`,
      [
        vehicle,
        `READY-VEHICLE-${vehicle}`,
        business,
        `RJ14${vehicle.replaceAll('-', '').slice(0, 8).toUpperCase()}`,
      ],
    );
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const root = `http://127.0.0.1:${address.port}`;
    const get = (kind: string, id: string, user = 'owner') =>
      fetch(`${root}/${kind}/${id}`, { headers: { 'x-test-user': user } });
    for (const [kind, id] of [
      ['drivers', driver],
      ['vehicles', vehicle],
    ] as const) {
      const response = await get(kind, id);
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('private, no-store');
      expect((await response.json()).data).toMatchObject({
        manualReviewReady: false,
        manualReviewBlockers: [
          kind === 'drivers'
            ? 'CURRENT_INDEPENDENT_DRIVER_REVIEW_REQUIRED'
            : 'CURRENT_INDEPENDENT_VEHICLE_REVIEW_REQUIRED',
        ],
      });
      expect((await get(kind, id, 'outsider')).status).not.toBe(200);
    }
    for (const [index, id] of assets.entries())
      await adminPool.query(
        `insert into app.driver_kyc_assets(id,driver_id,document_type,storage_path,mime_type,max_bytes,status,submitted_at)
         values ($1,$2,$3,$4,'image/png',100,'READY',now())`,
        [
          id,
          driver,
          index ? 'DRIVING_LICENSE' : 'AADHAAR_FRONT',
          `readiness-test/${id}`,
        ],
      );
    const types = [
      'REGISTRATION_CERTIFICATE',
      'FITNESS_CERTIFICATE',
      'INSURANCE_POLICY',
      'POLLUTION_UNDER_CONTROL',
    ];
    for (const [index, id] of documents.entries())
      await adminPool.query(
        `insert into app.vehicle_documents(id,vehicle_id,owner_business_id,document_type,file_name,storage_path,mime_type,file_size_bytes,status,uploaded_at,valid_until,uploaded_by_auth_user_id)
         values ($1,$2,$3,$4,'test.png',$5,'image/png',100,'PENDING_REVIEW',now(),current_date+30,$6)`,
        [id, vehicle, business, types[index], `readiness-test/${id}`, owner],
      );
    for (const id of assets)
      await adminPool.query(
        `insert into app.manual_document_reviews(driver_asset_id,decision,checks_performed,reason,expires_on,reviewer_user_id)
         values ($1,'MANUALLY_REVIEWED',array['Image legible'],'Reviewed supplied image',current_date+7,$2)`,
        [id, outsider],
      );
    for (const id of documents)
      await adminPool.query(
        `insert into app.manual_document_reviews(vehicle_document_id,decision,checks_performed,reason,expires_on,reviewer_user_id)
         values ($1,'MANUALLY_REVIEWED',array['Image legible'],'Reviewed supplied image',current_date+7,$2)`,
        [id, outsider],
      );
    // Document decisions do not themselves grant final entity approval.
    await adminPool.query(
      "update app.drivers set kyc_status='APPROVED' where id=$1",
      [driver],
    );
    await adminPool.query(
      "update app.vehicles set verification_status='VERIFIED' where id=$1",
      [vehicle],
    );
    for (const [kind, id] of [
      ['drivers', driver],
      ['vehicles', vehicle],
    ] as const) {
      const response = await get(kind, id);
      expect(response.status).toBe(200);
      const data = (await response.json()).data;
      expect(data.manualReviewReady).toBe(true);
      expect(data.manualReviewBlockers).toEqual([]);
      expect(Date.parse(data.manualReviewCheckedAt)).not.toBeNaN();
      expect(JSON.stringify(data)).not.toContain('readiness-test/');
    }
    await adminPool.query(
      `insert into app.manual_document_reviews(vehicle_document_id,decision,checks_performed,reason,reviewer_user_id)
       values ($1,'REJECTED',array['Replacement required'],'Document no longer current',$2)`,
      [documents[0], outsider],
    );
    const stale = await get('vehicles', vehicle);
    expect((await stale.json()).data.manualReviewReady).toBe(false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await adminPool.query(
      'delete from app.manual_document_reviews where driver_asset_id=any($1::uuid[]) or vehicle_document_id=any($2::uuid[])',
      [assets, documents],
    );
    await adminPool.query(
      'delete from app.driver_kyc_assets where id=any($1::uuid[])',
      [assets],
    );
    await adminPool.query(
      'delete from app.vehicle_documents where id=any($1::uuid[])',
      [documents],
    );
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
    await adminPool.query(
      'delete from better_auth."user" where id=any($1::text[])',
      [[owner, outsider]],
    );
  }
});
