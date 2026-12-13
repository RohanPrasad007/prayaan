import { randomUUID } from 'node:crypto';
import express from 'express';
import sharp from 'sharp';
import { afterAll, expect, it, vi } from 'vitest';
import { config } from './config.js';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import partyEway from './routes/party-eway.js';
import { storage } from './storage.js';
import {
  assertIsolatedAdminFixture,
  isolatedFixtureRoster,
} from './isolated-admin-fixture.js';

const localStorage = vi.hoisted(() => ({
  origin: '',
  files: new Map<string, { bytes: Buffer; type: string }>(),
}));
vi.mock('./storage.js', () => ({
  storage: () => ({
    createSignedUploadUrl: async (path: string) => ({
      data: {
        signedUrl:
          localStorage.origin + '/upload?path=' + encodeURIComponent(path),
        token: 'synthetic',
      },
      error: null,
    }),
    createSignedUrl: async (path: string) => ({
      data: {
        signedUrl:
          localStorage.origin + '/read?path=' + encodeURIComponent(path),
      },
      error: null,
    }),
    info: async (path: string) => {
      const file = localStorage.files.get(path);
      return {
        data: file ? { size: file.bytes.length, contentType: file.type } : null,
        error: null,
      };
    },
    remove: async (paths: string[]) => {
      paths.forEach((path) => localStorage.files.delete(path));
      return { data: [], error: null };
    },
  }),
}));
assertIsolatedAdminFixture();

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('records a private party bill without granting buyer or outsider authority', async () => {
  const users = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const businesses = [randomUUID(), randomUUID()];
  const order = randomUUID(),
    consignment = randomUUID();
  const category = randomUUID(),
    commodity = randomUUID(),
    lot = randomUUID();
  const adminEmail = `${users[3]}@example.invalid`;
  const storeApp = express();
  storeApp.put(
    '/upload',
    express.raw({ type: () => true, limit: 11 * 1024 * 1024 }),
    async (req, res) => {
      const request = new Request('http://localhost/upload', {
        method: 'PUT',
        headers: { 'content-type': req.header('content-type')! },
        body: new Uint8Array(req.body),
      });
      const form = await request.formData(),
        file = form.get('');
      if (!(file instanceof File)) {
        res.sendStatus(400);
        return;
      }
      localStorage.files.set(String(req.query.path), {
        bytes: Buffer.from(await file.arrayBuffer()),
        type: file.type,
      });
      res.sendStatus(200);
    },
  );
  storeApp.get('/read', (req, res) => {
    const file = localStorage.files.get(String(req.query.path));
    if (!file) {
      res.sendStatus(404);
      return;
    }
    res.type(file.type).send(file.bytes);
  });
  const storageServer = storeApp.listen(0),
    storageAddress = storageServer.address();
  if (!storageAddress || typeof storageAddress === 'string')
    throw Error('No local storage fixture port');
  localStorage.origin = `http://127.0.0.1:${storageAddress.port}`;
  const bucket = storage(config.FLEET_DOCUMENT_BUCKET);
  const paths: string[] = [];
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const index = Number(request.header('x-test-actor') ?? 0);
    actorContext.run(users[index]!, () => {
      (request as AuthedRequest).actor = {
        userId: users[index]!,
        sessionId: randomUUID(),
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(partyEway, errorHandler);
  const server = app.listen(0);
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No test port');
  const url = `http://127.0.0.1:${address.port}/consignments/${consignment}/eway`;
  const call = (
    path: string,
    method: string,
    body: object | undefined,
    actor: number,
  ) =>
    fetch(`${url}${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-test-actor': String(actor),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  try {
    for (const [index, user] of users.entries())
      await adminPool.query(
        'insert into better_auth."user"(id,name,email,"emailVerified") values ($1,$2,$3,$4)',
        [
          user,
          'E-way HTTP test',
          index === 3 ? adminEmail : `${user}@example.invalid`,
          index === 3,
        ],
      );
    await isolatedFixtureRoster(adminPool, [adminEmail], ['ADMIN']);
    for (const [index, business] of businesses.entries()) {
      await adminPool.query(
        `insert into app.businesses(id,public_ref,name,kind,created_by)
        values ($1,$2,'E-way HTTP test','VENDOR',$3)`,
        [business, `EWAY-HTTP-${business}`, users[index]],
      );
      await adminPool.query(
        "insert into app.business_memberships(business_id,auth_user_id,role) values ($1,$2,'OWNER')",
        [business, users[index]],
      );
    }
    await adminPool.query(
      'insert into app.commodity_categories(id,code,name) values ($1,$2,$3)',
      [category, `EWAY-HTTP-${category}`, 'E-way test category'],
    );
    await adminPool.query(
      'insert into app.commodities(id,category_id,code,name) values ($1,$2,$3,$4)',
      [commodity, category, `EWAY-HTTP-${commodity}`, 'E-way test commodity'],
    );
    await adminPool.query(
      `insert into app.product_lots
      (id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,commodity_id)
      values ($1,$2,$3,'Test lot','KG',100,10,1,$4)`,
      [lot, `EWAY-HTTP-LOT-${lot}`, businesses[0], commodity],
    );
    await adminPool.query(
      `insert into app.orders
      (id,public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor)
      values ($1,$2,$3,100,100,0)`,
      [order, `EWAY-HTTP-ORDER-${order}`, businesses[1]],
    );
    await adminPool.query(
      `insert into app.order_items
      (order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)
      values ($1,$2,$3,'Test lot','KG',1,100,100)`,
      [order, businesses[0], lot],
    );
    await adminPool.query(
      `insert into app.consignments(id,public_ref,order_id,seller_business_id)
      values ($1,$2,$3,$4)`,
      [consignment, `EWAY-HTTP-CARGO-${consignment}`, order, businesses[0]],
    );
    const visibility = await actorContext.run(users[0]!, () =>
      pool.query(
        'select app.actor_id() as actor,app.actor_member($1) as member,app.actor_consignment_ok($2) as allowed',
        [businesses[0], consignment],
      ),
    );
    expect(visibility.rows[0]).toMatchObject({
      actor: users[0],
      member: true,
      allowed: true,
    });
    expect(
      (
        await actorContext.run(users[0]!, () =>
          pool.query('select id from app.consignments where id=$1', [
            consignment,
          ]),
        )
      ).rowCount,
    ).toBe(1);

    const decision = {
      expectedVersion: 0,
      applicability: 'REQUIRED',
      reason: 'Seller requires official portal evidence',
      generatorBusinessId: businesses[0],
      generatorRole: 'SELLER',
      generatorIdentifier: 'TEST-SELLER',
    };
    expect((await call('/decision', 'PUT', decision, 1)).status).toBe(403);
    const accepted = await call('/decision', 'PUT', decision, 0);
    expect(accepted.status, await accepted.clone().text()).toBe(200);
    expect(
      (
        await call(
          '/decision',
          'PUT',
          { ...decision, reason: 'Stale decision must not overwrite' },
          0,
        )
      ).status,
    ).toBe(409);
    const buyerRead = await call('', 'GET', undefined, 1);
    expect(buyerRead.status, await buyerRead.clone().text()).toBe(200);
    expect((await buyerRead.json()).data).toMatchObject({
      consignmentId: consignment,
      sellerBusinessId: businesses[0],
      buyerBusinessId: businesses[1],
      pickupStarted: false,
      generators: expect.arrayContaining([
        { businessId: businesses[0], role: 'SELLER', name: 'E-way HTTP test' },
        { businessId: businesses[1], role: 'BUYER', name: 'E-way HTTP test' },
      ]),
      decision: { version: 1 },
    });
    expect((await call('', 'GET', undefined, 2)).status).toBe(404);

    const image = await sharp({
      create: { width: 12, height: 12, channels: 3, background: '#267a47' },
    })
      .png()
      .toBuffer();
    const billInput = {
      expectedDecisionVersion: 1,
      billNumber: '123456789012',
      invoiceReference: 'EWAY-TEST-INVOICE',
      issuedAt: new Date(Date.now() - 60_000).toISOString(),
      validUntil: new Date(Date.now() + 86_400_000).toISOString(),
      vehicleNumber: 'GJ01AB1234',
      mimeType: 'image/png',
      sizeBytes: image.length,
    };
    expect((await call('/upload-intents', 'POST', billInput, 1)).status).toBe(
      403,
    );
    expect(
      (
        await call(
          '/upload-intents',
          'POST',
          { ...billInput, expectedDecisionVersion: 2 },
          0,
        )
      ).status,
    ).toBe(409);
    const intent = await call('/upload-intents', 'POST', billInput, 0);
    expect(intent.status, await intent.clone().text()).toBe(201);
    const upload = (await intent.json()).data;
    const path = (
      await adminPool.query(
        'select evidence_path from app.eway_bill_records where id=$1',
        [upload.billId],
      )
    ).rows[0].evidence_path as string;
    paths.push(path);
    const multipart = new FormData();
    multipart.append('cacheControl', '0');
    multipart.append(
      '',
      new Blob([new Uint8Array(image)], { type: 'image/png' }),
      'controlled-evidence.png',
    );
    const sent = await fetch(upload.signedUploadUrl, {
      method: 'PUT',
      body: multipart,
      credentials: 'omit',
      redirect: 'error',
      headers: { 'x-upsert': 'false' },
    });
    expect(sent.status, await sent.clone().text()).toBe(200);
    const completed = await call(`/${upload.billId}/complete`, 'POST', {}, 0);
    expect(completed.status, await completed.clone().text()).toBe(200);
    expect((await completed.json()).data).toMatchObject({
      status: 'PARTY_SUPPLIED',
      officiallyVerified: false,
    });
    expect(
      (
        await call(
          `/${upload.billId}/review`,
          'POST',
          {
            decision: 'MANUALLY_REVIEWED',
            note: 'Evidence and fields inspected manually',
          },
          0,
        )
      ).status,
    ).toBe(403);
    const review = await call(
      `/${upload.billId}/review`,
      'POST',
      {
        decision: 'MANUALLY_REVIEWED',
        note: 'Evidence and fields inspected manually',
      },
      3,
    );
    expect(review.status, await review.clone().text()).toBe(200);
    expect((await review.json()).data).toMatchObject({
      status: 'MANUALLY_REVIEWED',
      officiallyVerified: false,
    });
    const download = await call(
      `/${upload.billId}/download`,
      'GET',
      undefined,
      1,
    );
    expect(download.status, await download.clone().text()).toBe(200);
    const signedReadUrl = (await download.json()).data.signedReadUrl as string;
    const read = await fetch(signedReadUrl);
    expect(read.status).toBe(200);
    expect(Buffer.from(await read.arrayBuffer())).toEqual(image);
    const file = await call(
      `/${upload.billId}/download?format=file`,
      'GET',
      undefined,
      1,
    );
    expect(file.status, await file.clone().text()).toBe(200);
    expect(file.headers.get('content-type')).toMatch(/^image\/png/);
    expect(file.headers.get('x-content-type-options')).toBe('nosniff');
    expect(Buffer.from(await file.arrayBuffer())).toEqual(image);
    expect(
      (
        await call(
          `/${upload.billId}/download?format=file`,
          'GET',
          undefined,
          2,
        )
      ).status,
    ).toBe(404);

    expect(
      (await call(`/${upload.billId}/download`, 'GET', undefined, 2)).status,
    ).toBe(404);
    const cancelled = await call(
      `/${upload.billId}/cancel`,
      'POST',
      { reason: 'Issuer reported portal cancellation' },
      0,
    );
    expect(cancelled.status, await cancelled.clone().text()).toBe(200);
    expect((await cancelled.json()).data.status).toBe('CANCELLED');
    expect(
      (
        await call(
          `/${upload.billId}/download?format=file`,
          'GET',
          undefined,
          1,
        )
      ).status,
    ).toBe(409);
    const expiredId = randomUUID();
    await adminPool.query(
      `insert into app.eway_bill_records
      (id,consignment_id,decision_version,bill_number,invoice_reference,issued_at,valid_until,
       vehicle_number,evidence_path,evidence_mime,evidence_size,status,submitted_by)
      values ($1,$2,1,'123456789013','EWAY-EXPIRED',now()-interval '2 days',
        now()-interval '1 day','GJ01AB1234',$3,'image/png',1,'PARTY_SUPPLIED',$4)`,
      [
        expiredId,
        consignment,
        `documents/eway/${consignment}/expired.png`,
        users[0],
      ],
    );
    expect(
      (await call(`/${expiredId}/download?format=file`, 'GET', undefined, 1))
        .status,
    ).toBe(409);
    const expiredReview = await call(
      `/${expiredId}/review`,
      'POST',
      {
        decision: 'MANUALLY_REVIEWED',
        note: 'Expired evidence cannot be current',
      },
      3,
    );
    expect(expiredReview.status).toBe(409);
    expect((await expiredReview.json()).error.code).toBe('EWAY_EXPIRED');
    await adminPool.query(
      "update app.eway_bill_records set status='CANCELLED' where id=$1",
      [expiredId],
    );
    const selfReviewId = randomUUID();
    await adminPool.query(
      `insert into app.eway_bill_records
      (id,consignment_id,decision_version,bill_number,invoice_reference,issued_at,valid_until,
       vehicle_number,evidence_path,evidence_mime,evidence_size,status,submitted_by)
      values ($1,$2,1,'123456789014','EWAY-SELF-REVIEW',now()-interval '1 hour',
        now()+interval '1 day','GJ01AB1234',$3,'image/png',1,'PARTY_SUPPLIED',$4)`,
      [
        selfReviewId,
        consignment,
        `documents/eway/${consignment}/self-review.png`,
        users[3],
      ],
    );
    const selfReview = await call(
      `/${selfReviewId}/review`,
      'POST',
      {
        decision: 'MANUALLY_REVIEWED',
        note: 'Reviewer must differ from submitter',
      },
      3,
    );
    expect(selfReview.status).toBe(403);
    expect((await selfReview.json()).error.code).toBe('SELF_REVIEW_FORBIDDEN');
    await adminPool.query(
      "update app.consignments set status='CANCELLED' where id=$1",
      [consignment],
    );
    expect(
      (await call('/decision', 'PUT', { ...decision, expectedVersion: 1 }, 0))
        .status,
    ).toBe(409);
    expect((await call('/upload-intents', 'POST', billInput, 0)).status).toBe(
      409,
    );
    expect(
      (
        await adminPool.query(
          'select status from app.eway_bill_records where id=$1',
          [selfReviewId],
        )
      ).rows[0].status,
    ).toBe('PARTY_SUPPLIED');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (paths.length) await bucket.remove(paths);
    storageServer.close();
    localStorage.files.clear();
    await adminPool.query(
      'delete from app.eway_events where consignment_id=$1',
      [consignment],
    );
    await adminPool.query(
      'delete from app.eway_bill_records where consignment_id=$1',
      [consignment],
    );
    await adminPool.query(
      'delete from app.eway_decisions where consignment_id=$1',
      [consignment],
    );
    await adminPool.query('delete from app.consignments where id=$1', [
      consignment,
    ]);
    await adminPool.query('delete from app.order_items where order_id=$1', [
      order,
    ]);
    await adminPool.query('delete from app.orders where id=$1', [order]);
    await adminPool.query('delete from app.product_lots where id=$1', [lot]);
    await adminPool.query('delete from app.commodities where id=$1', [
      commodity,
    ]);
    await adminPool.query('delete from app.commodity_categories where id=$1', [
      category,
    ]);
    await adminPool.query(
      'delete from app.business_memberships where business_id=any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from app.businesses where id=any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from app.platform_admin_roster where email=$1',
      [adminEmail],
    );
    await adminPool.query(
      'delete from better_auth."user" where id=any($1::text[])',
      [users],
    );
  }
}, 60_000);
