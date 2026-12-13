import { randomUUID } from 'node:crypto';
import express from 'express';
import sharp from 'sharp';
import { afterAll, expect, it } from 'vitest';
import { config } from './config.js';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import platform from './routes/platform.js';
import { storage } from './storage.js';
import {
  assertIsolatedAdminFixture,
  isolatedFixtureRoster,
} from './isolated-admin-fixture.js';

assertIsolatedAdminFixture();

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('limits document review and private evidence to independent platform staff', async () => {
  const users = Array.from({ length: 4 }, () => randomUUID());
  const [submitter, reviewer, secondReviewer, outsider] = users;
  const business = randomUUID(),
    vehicle = randomUUID(),
    documentId = randomUUID();
  const path = `manual-review-test/${documentId}.png`;
  const bucket = storage(config.FLEET_DOCUMENT_BUCKET);
  const file = await sharp({
    create: { width: 8, height: 8, channels: 3, background: '#5a72a1' },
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
  app.use(platform, errorHandler);
  const server = app.listen(0);
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No test port');
  const base = `http://127.0.0.1:${address.port}`;
  const call = (
    suffix: string,
    method: string,
    actor: number,
    body?: object,
    key = randomUUID(),
  ) =>
    fetch(`${base}/platform/${suffix}`, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-test-actor': String(actor),
        ...(method === 'GET' ? {} : { 'idempotency-key': key }),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  try {
    for (const user of users)
      await adminPool.query(
        'insert into better_auth."user"(id,name,email,"emailVerified") values ($1,$2,$3,true)',
        [user, 'Manual HTTP test', `${user}@example.invalid`],
      );
    await isolatedFixtureRoster(
      adminPool,
      [submitter, reviewer, secondReviewer].map(
        (id) => `${id}@example.invalid`,
      ),
      ['ADMIN', 'ADMIN', 'ADMIN'],
    );
    await adminPool.query(
      "insert into app.businesses(id,public_ref,name,kind,created_by) values ($1,$2,'Manual HTTP test','FLEET_OWNER',$3)",
      [business, `MANUAL-HTTP-${business}`, submitter],
    );
    await adminPool.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values ($1,$2,'OWNER')",
      [business, submitter],
    );
    await adminPool.query(
      `insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity)
       values ($1,$2,$3,$4,'OPEN',1000,10,10)`,
      [
        vehicle,
        `MANUAL-HTTP-VEHICLE-${vehicle}`,
        business,
        `GJ01${vehicle.replaceAll('-', '').slice(0, 7).toUpperCase()}`,
      ],
    );
    await adminPool.query(
      `insert into app.vehicle_documents(id,vehicle_id,owner_business_id,document_type,file_name,
        storage_path,mime_type,file_size_bytes,status,uploaded_at,valid_until,uploaded_by_auth_user_id)
       values ($1,$2,$3,'REGISTRATION_CERTIFICATE','test.png',$4,'image/png',$5,
        'PENDING_REVIEW',now(),current_date+30,$6)`,
      [documentId, vehicle, business, path, file.length, submitter],
    );
    expect(
      (await bucket.upload(path, file, { contentType: 'image/png' })).error,
    ).toBeNull();
    const suffix = `document-reviews/VEHICLE_DOCUMENT/${documentId}`;
    expect((await call('document-review-queue', 'GET', 3)).status).toBe(403);
    const queue = await call(
      'document-review-queue?kind=VEHICLE_DOCUMENT',
      'GET',
      1,
    );
    expect(queue.status, await queue.clone().text()).toBe(200);
    expect(
      (await queue.json()).data.some(
        (row: { id: string }) => row.id === documentId,
      ),
    ).toBe(true);
    const detail = await call(suffix, 'GET', 1);
    expect(detail.status, await detail.clone().text()).toBe(200);
    const view = (await detail.json()).data;
    expect(view.officialVerification).toBe(false);
    const read = await fetch(view.signedReadUrl);
    expect(read.status).toBe(200);
    expect(Buffer.from(await read.arrayBuffer())).toEqual(file);
    const approval = {
      decision: 'MANUALLY_REVIEWED',
      checksPerformed: ['Image legible', 'Fields compared'],
      reason: 'Reviewed supplied document only',
      expiresOn: new Date(Date.now() + 5 * 86_400_000)
        .toISOString()
        .slice(0, 10),
    };
    expect((await call(suffix, 'POST', 0, approval)).status).toBe(403);
    expect((await call(suffix, 'POST', 3, approval)).status).toBe(403);
    const key = randomUUID();
    const reviewed = await call(suffix, 'POST', 1, approval, key);
    expect(reviewed.status, await reviewed.clone().text()).toBe(201);
    expect((await reviewed.json()).data.decision).toBe('MANUALLY_REVIEWED');
    const replay = await call(suffix, 'POST', 1, approval, key);
    expect(replay.status).toBe(201);
    const count = await adminPool.query(
      'select count(*)::int as count from app.manual_document_reviews where vehicle_document_id=$1',
      [documentId],
    );
    expect(count.rows[0].count).toBe(1);
    const suspected = await call(suffix, 'POST', 1, {
      decision: 'SUSPECTED_FORGERY',
      checksPerformed: ['Issuer mark mismatch'],
      reason: 'Potentially altered certificate image',
    });
    expect(suspected.status, await suspected.clone().text()).toBe(201);
    expect((await call(suffix, 'POST', 1, approval)).status).toBe(403);
    expect((await call(suffix, 'POST', 2, approval)).status).toBe(201);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await bucket.remove([path]);
    await adminPool.query(
      'delete from app.platform_audit where actor_user_id=any($1::text[])',
      [users],
    );
    await adminPool.query(
      'delete from app.idempotency_records where actor_user_id=any($1::text[])',
      [users],
    );
    await adminPool.query(
      'delete from app.manual_document_reviews where vehicle_document_id=$1',
      [documentId],
    );
    await adminPool.query('delete from app.vehicle_documents where id=$1', [
      documentId,
    ]);
    await adminPool.query('delete from app.vehicles where id=$1', [vehicle]);
    await adminPool.query(
      'delete from app.business_memberships where business_id=$1',
      [business],
    );
    await adminPool.query('delete from app.businesses where id=$1', [business]);
    await adminPool.query(
      'delete from app.platform_admin_roster where email=any($1::text[])',
      [
        [submitter, reviewer, secondReviewer].map(
          (id) => `${id}@example.invalid`,
        ),
      ],
    );
    await adminPool.query(
      'delete from better_auth."user" where id=any($1::text[])',
      [users],
    );
  }
}, 60_000);
