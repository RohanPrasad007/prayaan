import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

const codes = vi.hoisted(() => new Map<string, string>());
const fakeStorage = vi.hoisted(() => ({
  url: '',
  objects: new Map<string, { size: number; contentType: string }>(),
}));
vi.mock('./email-otp-delivery.js', () => ({
  sendEmailOtp: vi.fn(async (email: string, code: string) => {
    codes.set(email, code);
  }),
}));
vi.mock('./storage.js', () => ({
  storage: () => ({
    createSignedUploadUrl: async (path: string) => ({
      data: {
        signedUrl: `${fakeStorage.url}/${encodeURIComponent(path)}`,
        token: 'test-token',
      },
      error: null,
    }),
    info: async (path: string) => {
      const object = fakeStorage.objects.get(path);
      return object
        ? { data: object, error: null }
        : { data: null, error: { statusCode: '404' } };
    },
  }),
}));

let server: Server;
let uploadServer: Server;
let base: string;
let adminPool: (typeof import('./db.js'))['adminPool'];
let runtimePool: (typeof import('./db.js'))['pool'];
let actorContext: (typeof import('./db.js'))['actorContext'];
let transaction: (typeof import('./db.js'))['transaction'];

const loopbackDatabase = (() => {
  try {
    return ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(process.env.DATABASE_URL || '').hostname);
  } catch {
    return false;
  }
})();

beforeAll(async () => {
  if (!loopbackDatabase) return;
  vi.stubEnv('EMAIL_OTP_MODE', 'smtp');
  vi.stubEnv('SMTP_HOST', 'smtp.example.test');
  vi.stubEnv('SMTP_PORT', '587');
  vi.stubEnv('SMTP_USER', 'ci@example.test');
  vi.stubEnv('SMTP_PASSWORD', 'ci-only-placeholder');
  vi.stubEnv('SMTP_FROM', 'ci@example.test');
  const { createApp } = await import('./server.js');
  ({
    adminPool,
    pool: runtimePool,
    actorContext,
    transaction,
  } = await import('./db.js'));
  await adminPool.query('truncate better_auth."rateLimit"');
  uploadServer = createServer(async (request, response) => {
    if (request.method !== 'PUT' || !request.url) {
      response.writeHead(405).end();
      return;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const body = Buffer.concat(chunks);
    fakeStorage.objects.set(decodeURIComponent(request.url.slice(1)), {
      size: body.length,
      contentType: request.headers['content-type'] || '',
    });
    response.writeHead(200).end();
  }).listen(0, '127.0.0.1');
  await once(uploadServer, 'listening');
  fakeStorage.url = `http://127.0.0.1:${(uploadServer.address() as AddressInfo).port}`;
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}, 60_000);

afterAll(async () => {
  if (server)
    await new Promise<void>((resolve) => server.close(() => resolve()));
  if (uploadServer)
    await new Promise<void>((resolve) => uploadServer.close(() => resolve()));
  if (adminPool) await adminPool.end();
  vi.unstubAllEnvs();
}, 30_000);

it.skipIf(!loopbackDatabase)('rejects foreign evidence and persists a signed-in driver incident exactly once', async () => {
  const email = `incident-http-${randomUUID()}@example.test`;
  const send = await fetch(`${base}/api/auth/email-otp/send-verification-otp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:43219',
    },
    body: JSON.stringify({ email, type: 'sign-in' }),
  });
  expect(send.status, await send.clone().text()).toBe(200);
  const code = codes.get(email);
  expect(code).toMatch(/^\d{6}$/);
  const signIn = await fetch(`${base}/api/auth/sign-in/email-otp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:43219',
    },
    body: JSON.stringify({ email, otp: code }),
  });
  expect(signIn.status, await signIn.clone().text()).toBe(200);
  const cookie = signIn.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');
  const me = await fetch(`${base}/api/v1/me`, { headers: { Cookie: cookie } });
  expect(me.status).toBe(200);
  const actor = (await me.json()).data.userId as string;

  const business = randomUUID();
  const driver = randomUUID();
  const vehicle = randomUUID();
  const trip = randomUUID();
  const otherTrip = randomUUID();
  let media = randomUUID();
  let evidence = randomUUID();
  const foreignMedia = randomUUID();
  const foreignEvidence = randomUUID();
  const rejectedMedia: string[] = [];
  try {
    await adminPool.query(
      `insert into app.businesses (id,public_ref,name,kind,created_by)
       values ($1,$2,'Incident HTTP fleet','FLEET_OWNER',$3)`,
      [business, `BUS-${business}`, actor],
    );
    await adminPool.query(
      `insert into app.business_memberships (business_id,auth_user_id,role)
       values ($1,$2,'OWNER')`,
      [business, actor],
    );
    await adminPool.query(
      `insert into app.drivers (id,public_ref,owner_business_id,auth_user_id,full_name,phone_e164,status,kyc_status)
       values ($1,$2,$3,$4,'HTTP driver',$5,'ACTIVE','APPROVED')`,
      [
        driver,
        `DRV-${driver}`,
        business,
        actor,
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
      [trip, driver, vehicle, actor],
    );
    await adminPool.query(
      `insert into app.media_assets (id,trip_id,driver_id,storage_path,mime_type,max_bytes,status,verified_at)
       values ($1,$2,$3,$4,'image/png',1024,'READY',now())`,
      [foreignMedia, otherTrip, driver, `tests/incidents/${foreignMedia}.png`],
    );
    await adminPool.query(
      `insert into app.evidence_records (id,trip_id,driver_id,kind,storage_path,media_asset_id)
       values ($1,$2,$3,'INCIDENT',$4,$5)`,
      [
        foreignEvidence,
        otherTrip,
        driver,
        `tests/incidents/${foreignMedia}.png`,
        foreignMedia,
      ],
    );

    const image = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
      'base64',
    );
    const intent = await fetch(
      `${base}/api/v1/driver/trips/${trip}/media-upload-intents`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          mimeType: 'image/png',
          sizeBytes: image.length,
        }),
      },
    );
    expect(intent.status, await intent.clone().text()).toBe(201);
    const upload = (await intent.json()).data;
    expect(upload.mediaAssetId).toMatch(/^[0-9a-f-]{36}$/);
    media = upload.mediaAssetId;
    const premature = await fetch(
      `${base}/api/v1/driver/media/${upload.mediaAssetId}/complete`,
      {
        method: 'POST',
        headers: { Cookie: cookie },
      },
    );
    expect(premature.status, await premature.clone().text()).toBe(409);
    expect((await premature.json()).error.code).toBe('UPLOAD_INCOMPLETE');
    const put = await fetch(upload.signedUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'image/png' },
      body: image,
    });
    expect(put.status).toBe(200);
    const completions = await Promise.all(
      Array.from({ length: 8 }, () =>
        fetch(`${base}/api/v1/driver/media/${upload.mediaAssetId}/complete`, {
          method: 'POST',
          headers: { Cookie: cookie },
        }),
      ),
    );
    for (const completed of completions) {
      expect(completed.status, await completed.clone().text()).toBe(200);
      expect((await completed.json()).data.status).toBe('READY');
    }
    const completionRetry = await fetch(
      `${base}/api/v1/driver/media/${upload.mediaAssetId}/complete`,
      {
        method: 'POST',
        headers: { Cookie: cookie },
      },
    );
    expect(completionRetry.status, await completionRetry.clone().text()).toBe(
      200,
    );
    expect((await completionRetry.json()).data.status).toBe('READY');
    const recorded = await fetch(
      `${base}/api/v1/driver/trips/${trip}/evidence`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          kind: 'INCIDENT',
          mediaAssetId: upload.mediaAssetId,
          metadata: {},
        }),
      },
    );
    expect(recorded.status, await recorded.clone().text()).toBe(201);
    const recordedEvidence = (await recorded.json()).data.id;
    expect(recordedEvidence).toMatch(/^[0-9a-f-]{36}$/);
    evidence = recordedEvidence;
    const evidenceRetry = await fetch(
      `${base}/api/v1/driver/trips/${trip}/evidence`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          kind: 'INCIDENT',
          mediaAssetId: upload.mediaAssetId,
          metadata: {},
        }),
      },
    );
    expect(evidenceRetry.status, await evidenceRetry.clone().text()).toBe(200);
    expect((await evidenceRetry.json()).data.id).toBe(recordedEvidence);
    const conflictingKind = await fetch(
      `${base}/api/v1/driver/trips/${trip}/evidence`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          kind: 'LOADING',
          mediaAssetId: upload.mediaAssetId,
          metadata: {},
        }),
      },
    );
    expect(conflictingKind.status, await conflictingKind.clone().text()).toBe(
      409,
    );
    const ready = await adminPool.query(
      'select status from app.media_assets where id=$1',
      [upload.mediaAssetId],
    );
    expect(ready.rows[0].status).toBe('READY');

    const badIntent = await fetch(
      `${base}/api/v1/driver/trips/${trip}/media-upload-intents`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          mimeType: 'image/png',
          sizeBytes: image.length,
        }),
      },
    );
    expect(badIntent.status, await badIntent.clone().text()).toBe(201);
    const badUpload = (await badIntent.json()).data;
    rejectedMedia.push(badUpload.mediaAssetId);
    const wrongType = await fetch(badUpload.signedUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'image/jpeg' },
      body: image,
    });
    expect(wrongType.status).toBe(200);
    const rejected = await fetch(
      `${base}/api/v1/driver/media/${badUpload.mediaAssetId}/complete`,
      {
        method: 'POST',
        headers: { Cookie: cookie },
      },
    );
    expect(rejected.status, await rejected.clone().text()).toBe(400);
    expect((await rejected.json()).error.code).toBe('INVALID_MEDIA');
    const rejectedEvidence = await fetch(
      `${base}/api/v1/driver/trips/${trip}/evidence`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          kind: 'INCIDENT',
          mediaAssetId: badUpload.mediaAssetId,
        }),
      },
    );
    expect(rejectedEvidence.status, await rejectedEvidence.clone().text()).toBe(
      400,
    );
    // Use the route-generated IDs for the remainder of the incident journey.
    const visible = await actorContext.run(actor, () =>
      runtimePool.query('select id from app.evidence_records where id=$1', [
        evidence,
      ]),
    );
    expect(visible.rows.map((row) => row.id)).toEqual([evidence]);
    const visibleInTransaction = await actorContext.run(actor, () =>
      transaction((client) =>
        client.query(
          `select id from app.evidence_records
       where id = any($1::uuid[]) and trip_id=$2 and driver_id=$3 and kind='INCIDENT'`,
          [[evidence], trip, driver],
        ),
      ),
    );
    expect(visibleInTransaction.rows.map((row) => row.id)).toEqual([evidence]);
    const endpoint = `${base}/api/v1/driver/trips/${trip}/incidents`;
    const post = (ids: string[], key: string) =>
      fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          'Idempotency-Key': key,
        },
        body: JSON.stringify({
          category: 'BREAKDOWN',
          description: 'Engine stopped on the highway',
          evidenceIds: ids,
        }),
      });
    const invalid = await post([foreignEvidence], `incident-${randomUUID()}`);
    expect(invalid.status, await invalid.clone().text()).toBe(400);
    const before = await adminPool.query(
      'select count(*)::int as count from app.incidents where trip_id=$1',
      [trip],
    );
    expect(before.rows[0].count).toBe(0);

    const key = `incident-${randomUUID()}`;
    const created = await post([evidence], key);
    expect(created.status, await created.clone().text()).toBe(201);
    const payload = (await created.json()).data;
    expect(payload.evidence_ids).toEqual([evidence]);
    const retry = await post([evidence], key);
    expect(retry.status, await retry.clone().text()).toBe(201);
    expect((await retry.json()).data.id).toBe(payload.id);
    const links = await adminPool.query(
      'select evidence_id from app.incident_evidence where incident_id=$1',
      [payload.id],
    );
    expect(links.rows.map((row) => row.evidence_id)).toEqual([evidence]);
    const detail = await fetch(`${base}/api/v1/incidents/${payload.id}`, {
      headers: { Cookie: cookie },
    });
    expect(detail.status, await detail.clone().text()).toBe(200);
    expect((await detail.json()).data.evidence_ids).toEqual([evidence]);

    const concurrentKey = `incident-${randomUUID()}`;
    const concurrent = await Promise.all(
      Array.from({ length: 12 }, () => post([], concurrentKey)),
    );
    const statuses = concurrent.map((response) => response.status);
    expect(statuses).toContain(201);
    expect(statuses.every((status) => status === 201 || status === 409)).toBe(
      true,
    );
    const count = await adminPool.query(
      'select count(*)::int as count from app.incidents where trip_id=$1',
      [trip],
    );
    expect(count.rows[0].count).toBe(2);
  } finally {
    await adminPool.query(
      'delete from app.incidents where trip_id = any($1::uuid[])',
      [[trip, otherTrip]],
    );
    await adminPool.query(
      'delete from app.evidence_records where id = any($1::uuid[])',
      [[evidence, foreignEvidence]],
    );
    await adminPool.query(
      'delete from app.media_assets where id = any($1::uuid[])',
      [[media, foreignMedia, ...rejectedMedia]],
    );
    await adminPool.query(
      'delete from app.driver_assignments where trip_id=$1',
      [trip],
    );
    await adminPool.query('delete from app.trips where id = any($1::uuid[])', [
      [trip, otherTrip],
    ]);
    await adminPool.query('delete from app.vehicles where id=$1', [vehicle]);
    await adminPool.query(
      'delete from app.driver_sessions where driver_id=$1',
      [driver],
    );
    await adminPool.query('delete from app.drivers where id=$1', [driver]);
    await adminPool.query(
      'delete from app.business_memberships where business_id=$1',
      [business],
    );
    await adminPool.query('delete from app.businesses where id=$1', [business]);
  }
}, 60_000);
