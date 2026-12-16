import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { beforeAll, beforeEach, afterAll, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import { createApp } from './server.js';
import { prepareJudgeDemo } from './judge-demo-prepare.js';
import { storage } from './storage.js';

const emails = vi.hoisted(() => new Map<string, string>());
vi.mock('./email-otp-delivery.js', () => ({
  sendEmailOtp: vi.fn(async (email: string, code: string) => {
    emails.set(email, code);
  }),
}));
vi.mock('./road-routing.js', async (original) => ({
  ...(await original<typeof import('./road-routing.js')>()),
  roadRoute: vi.fn(async () => ({
    distanceM: 175000,
    durationSeconds: 10800,
    provider: 'GEOAPIFY',
    profile: 'drive',
    observedAt: new Date().toISOString(),
    truckSafe: false,
  })),
}));
import { authForApp, type AppAuthScope } from './auth.js';
import { adminPool, authPool, pool } from './db.js';
import { asyncRoute, errorHandler, requireActor } from './http.js';
import {
  assertJudgeTarget,
  seedJudgeDemo,
  judgeId,
} from './judge-demo-seed.js';

let server: Server, base: string;
const installation = config.JUDGE_DEMO_INSTALLATION_ID!;
const sharedOptions = {
  databaseMode: 'SHARED_STAGING' as const,
  allowStagingAdmin: true,
};
const ordinaryUser = 'judge-coexistence-ordinary-user';
const ordinaryBusiness = judgeId(installation, 'ordinary-fixture');
beforeAll(async () => {
  assertJudgeTarget(config.DATABASE_URL, installation);
  expect(config.JUDGE_DEMO_ENABLED).toBe(true);
  const q = await adminPool.connect();
  try {
    await q.query('begin');
    await q.query(
      'insert into better_auth."user"(id,name,email,"emailVerified") values($1,$2,$3,true) on conflict(id) do nothing',
      [
        ordinaryUser,
        'Existing staging fixture',
        'existing-staging@example.test',
      ],
    );
    await q.query(
      "insert into app.profiles(auth_user_id,display_name) values($1,'Existing staging fixture') on conflict do nothing",
      [ordinaryUser],
    );
    await q.query(
      "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,'EXISTING-STAGING-FIXTURE','Existing business','VENDOR',$2) on conflict do nothing",
      [ordinaryBusiness, ordinaryUser],
    );
    await q.query(
      "insert into app.business_operation_contacts(business_id,kind,contact_name,phone_verification,updated_by) values($1,'DELIVERY','Existing contact','MISSING',$2) on conflict do nothing",
      [ordinaryBusiness, ordinaryUser],
    );
    await seedJudgeDemo(
      q,
      installation,
      new Date(Date.now() + 86400000),
      true,
      sharedOptions,
    );
    await q.query('commit');
  } catch (error) {
    await q.query('rollback');
    throw error;
  } finally {
    q.release();
  }
  const app = createApp();
  app.get(
    '/probe',
    requireActor,
    asyncRoute(async (_req, res) => {
      const rows = await pool.query(
        'select business_id from app.business_memberships where auth_user_id=app.actor_id()',
      );
      const contacts = await pool.query(
        'select business_id from app.business_operation_contacts',
      );
      const role = await pool.query('select app.platform_role() as role');
      const existing = await pool.query(
        'select id from app.businesses where id=$1',
        [ordinaryBusiness],
      );
      res.json({
        businesses: rows.rows,
        contacts: contacts.rows,
        role: role.rows[0].role,
        existing: existing.rows,
      });
    }),
  );
  app.use(errorHandler);
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
beforeEach(async () => {
  // Each case owns its auth request budget on this asserted disposable DB.
  // Keep the production rate limits intact rather than relaxing them for tests.
  assertJudgeTarget(config.DATABASE_URL, installation);
  await adminPool.query('truncate better_auth."rateLimit"');
});
afterAll(async () => {
  if (server)
    await new Promise<void>((resolve) => server.close(() => resolve()));
  await Promise.all([adminPool.end(), authPool.end(), pool.end()]);
});
const prefix = (scope: AppAuthScope) =>
  `/api/auth${scope === 'legacy' ? '' : `/${scope}`}`;
async function login(scope: AppAuthScope, key: string, extra = {}) {
  return fetch(base + prefix(scope) + '/judge-sign-in', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:3000',
    },
    body: JSON.stringify({ email: `${key}@judge.prayaan.invalid`, ...extra }),
  });
}
it('seeds correct packing and reruns without overwriting judge activity', async () => {
  const packing =
    await adminPool.query(`select units_per_pack,length_mm,width_mm,height_mm,gross_weight_grams from app.seller_packing_profile_versions v
    join app.seller_packing_profiles p on p.id=v.profile_id where p.created_by like 'judge-demo:%'`);
  expect(packing.rows).toHaveLength(2);
  for (const row of packing.rows)
    expect(row).toMatchObject({
      units_per_pack: '50.0000',
      length_mm: 800,
      width_mm: 500,
      height_mm: 250,
      gross_weight_grams: 51000,
    });
  const q = await adminPool.connect();
  try {
    await q.query('begin');
    expect(
      (
        await seedJudgeDemo(
          q,
          installation,
          new Date(Date.now() + 86400000),
          true,
          sharedOptions,
        )
      ).alreadySeeded,
    ).toBe(true);
    await q.query('rollback');
  } finally {
    q.release();
  }
});
it('issues real scoped cookies and native bearer sessions without OTP', async () => {
  for (const [scope, key] of [
    ['vendor', 'buyer-a'],
    ['vendor', 'buyer-b'],
    ['vendor', 'seller-a'],
    ['vendor', 'seller-b'],
    ['fleet', 'fleet'],
    ['driver', 'driver'],
    ['legacy', 'admin'],
  ] as const) {
    const response = await login(scope, key);
    expect(response.status, await response.clone().text()).toBe(200);
    expect(response.headers.getSetCookie().join(';')).toContain(
      scope === 'legacy'
        ? 'better-auth.session_token='
        : `vt-${scope}.session_token=`,
    );
    const body = await response.json();
    expect(body.user.id).toBe(`judge-demo:${installation}:${key}`);
    const session = await fetch(base + prefix(scope) + '/get-session', {
      headers: { Authorization: `Bearer ${body.token}` },
    });
    const data = await session.json();
    expect(data.user.id).toBe(body.user.id);
    expect(Date.parse(data.session.expiresAt)).toBeLessThanOrEqual(
      Date.now() + 4 * 3600000,
    );
    const probe = await fetch(base + '/probe', {
      headers: {
        Authorization: `Bearer ${body.token}`,
        ...(scope === 'legacy' ? {} : { 'X-VT-App': scope }),
      },
    });
    expect(probe.status, await probe.clone().text()).toBe(200);
    const visible = await probe.json();
    expect(visible.role).toBe(key === 'admin' ? 'ADMIN' : null);
    if (scope === 'vendor' || scope === 'fleet') {
      expect(visible.businesses).toHaveLength(1);
      for (const contact of visible.contacts)
        expect(contact.business_id).toBe(visible.businesses[0].business_id);
    }
    if (scope === 'driver')
      expect(
        (
          await fetch(base + '/probe', {
            headers: {
              Authorization: `Bearer ${body.token}`,
              'X-VT-App': 'vendor',
            },
          })
        ).status,
      ).toBe(401);
  }
});
it('rejects arbitrary identity input, wrong app roles and untrusted origins', async () => {
  expect((await login('vendor', 'admin')).status).toBe(403);
  expect(
    (await login('vendor', 'buyer-a', { accountKey: 'buyer-a' })).status,
  ).toBe(400);
  expect((await login('vendor', 'unknown')).status).toBe(403);
  const untrusted = await fetch(base + prefix('vendor') + '/judge-sign-in', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://untrusted.example',
    },
    body: JSON.stringify({ email: 'buyer-a@judge.prayaan.invalid' }),
  });
  expect(untrusted.status).toBe(403);
});
it('stops new sign-ins and existing API access when disabled or expired', async () => {
  const issued = await login('vendor', 'buyer-a');
  expect(issued.status).toBe(200);
  const { token } = await issued.json();
  config.JUDGE_DEMO_ENABLED = false;
  try {
    expect((await login('vendor', 'buyer-a')).status).toBe(404);
    expect(
      (
        await fetch(base + '/probe', {
          headers: { Authorization: `Bearer ${token}`, 'X-VT-App': 'vendor' },
        })
      ).status,
    ).toBe(401);
  } finally {
    config.JUDGE_DEMO_ENABLED = true;
  }
  await adminPool.query('update app.judge_demo_environment set active=false');
  try {
    expect((await login('vendor', 'buyer-a')).status).toBe(403);
    expect(
      (
        await fetch(base + '/probe', {
          headers: { Authorization: `Bearer ${token}`, 'X-VT-App': 'vendor' },
        })
      ).status,
    ).toBe(401);
  } finally {
    await adminPool.query('update app.judge_demo_environment set active=true');
  }
  const original = (
    await adminPool.query('select expires_at from app.judge_demo_environment')
  ).rows[0].expires_at;
  await adminPool.query(
    "update app.judge_demo_environment set expires_at=now()-interval '1 second'",
  );
  try {
    expect((await login('vendor', 'buyer-a')).status).toBe(403);
    expect(
      (
        await fetch(base + '/probe', {
          headers: { Authorization: `Bearer ${token}`, 'X-VT-App': 'vendor' },
        })
      ).status,
    ).toBe(401);
  } finally {
    await adminPool.query(
      'update app.judge_demo_environment set expires_at=$1',
      [original],
    );
  }
});
it('requires explicit shared mode and preserves ordinary data', async () => {
  const q = await adminPool.connect();
  try {
    await q.query('begin');
    await expect(
      seedJudgeDemo(q, installation, new Date(Date.now() + 86400000), true, {
        databaseMode: 'SHARED_STAGING',
      }),
    ).rejects.toThrow('confirmation');
    const before = await q.query(
      'select row_to_json(b) as record from app.businesses b where id=$1',
      [ordinaryBusiness],
    );
    await seedJudgeDemo(
      q,
      installation,
      new Date(Date.now() + 86400000),
      true,
      sharedOptions,
    );
    expect(
      (
        await q.query(
          'select row_to_json(b) as record from app.businesses b where id=$1',
          [ordinaryBusiness],
        )
      ).rows,
    ).toEqual(before.rows);
  } finally {
    await q.query('rollback');
    q.release();
  }
});
it('keeps ordinary session refresh while capping judge sessions', async () => {
  const ctx = await authForApp('vendor').$context;
  const session = await ctx.internalAdapter.createSession(
    ordinaryUser,
    false,
    { expiresAt: new Date(Date.now() + 3600000) },
    true,
  );
  const response = await fetch(base + prefix('vendor') + '/get-session', {
    headers: { Authorization: `Bearer ${session.token}` },
  });
  expect(response.status).toBe(200);
  expect(Date.parse((await response.json()).session.expiresAt)).toBeGreaterThan(
    Date.now() + 6 * 86400000,
  );
});
it('makes the explicitly authorized Admin access visible', async () => {
  const response = await login('legacy', 'admin');
  const { token } = await response.json();
  const probe = await fetch(base + '/probe', {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect((await probe.json()).existing).toContainEqual({
    id: ordinaryBusiness,
  });
});
it('prepares the judge Fleet, Driver and truck through the real application APIs and safely resumes', async () => {
  const run = () =>
    prepareJudgeDemo({
      installation,
      options: sharedOptions,
      base,
      db: adminPool,
      upload: async (ticket, bytes) => {
        const result = await storage(ticket.bucket).uploadToSignedUrl(
          ticket.storagePath,
          ticket.token,
          bytes,
          { contentType: 'image/png' },
        );
        expect(result.error).toBeNull();
      },
    });
  await run();
  const entities = await adminPool.query(
    `select
    (select kyc_status from app.drivers where id=$1) as driver_status,
    (select verification_status from app.vehicles where id=$2) as vehicle_status,
    (select count(*)::int from app.manual_document_reviews where reviewer_user_id=$3) as reviews,
    (select count(*)::int from app.fleet_service_corridors where fleet_business_id=$4) as corridors`,
    [
      judgeId(installation, 'driver'),
      judgeId(installation, 'vehicle'),
      `judge-demo:${installation}:admin`,
      judgeId(installation, 'fleet'),
    ],
  );
  expect(entities.rows[0]).toMatchObject({
    driver_status: 'APPROVED',
    vehicle_status: 'VERIFIED',
    reviews: 6,
    corridors: 2,
  });
  await run();
  expect(
    (
      await adminPool.query(
        'select count(*)::int as count from app.manual_document_reviews where reviewer_user_id=$1',
        [`judge-demo:${installation}:admin`],
      )
    ).rows[0].count,
  ).toBe(6);
  expect(
    (
      await adminPool.query(
        'select count(*)::int as count from app.fleet_service_corridors where fleet_business_id=$1',
        [judgeId(installation, 'fleet')],
      )
    ).rows[0].count,
  ).toBe(2);
});
it('restores every seeded role into its real app context', async () => {
  for (const [scope, key] of [
    ['vendor', 'buyer-a'],
    ['vendor', 'buyer-b'],
    ['vendor', 'seller-a'],
    ['vendor', 'seller-b'],
    ['fleet', 'fleet'],
    ['driver', 'driver'],
    ['legacy', 'admin'],
  ] as const) {
    const response = await login(scope, key);
    expect(response.status, await response.clone().text()).toBe(200);
    const { token } = await response.json();
    const headers = {
      Authorization: `Bearer ${token}`,
      ...(scope === 'legacy' ? {} : { 'X-VT-App': scope }),
    };
    if (scope === 'driver')
      expect(
        (
          await fetch(base + '/api/v1/driver/session', {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: '{}',
          })
        ).status,
      ).toBe(200);
    const context = await fetch(
      base +
        (scope === 'legacy'
          ? '/api/v1/platform/me'
          : `/api/v1/app-context/${scope}`),
      { headers },
    );
    expect(context.status, await context.clone().text()).toBe(200);
    const body = await context.json();
    if (scope === 'legacy') expect(body.data.role).toBe('ADMIN');
    else {
      expect(body.data.state).toBe('READY');
      expect(
        body.data.context[scope === 'driver' ? 'driverId' : 'businessId'],
      ).toBe(judgeId(installation, key));
    }
  }
});
it('preserves normal email OTP sign-in while judge access is enabled', async () => {
  const mode = config.EMAIL_OTP_MODE;
  config.EMAIL_OTP_MODE = 'smtp';
  try {
    const email = 'existing-staging@example.test';
    const send = await fetch(
      base + prefix('vendor') + '/email-otp/send-verification-otp',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3000',
        },
        body: JSON.stringify({ email, type: 'sign-in' }),
      },
    );
    expect(send.status, await send.clone().text()).toBe(200);
    expect(emails.get(email)).toMatch(/^\d{6}$/);
    const signIn = await fetch(base + prefix('vendor') + '/sign-in/email-otp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:3000',
      },
      body: JSON.stringify({ email, otp: emails.get(email) }),
    });
    expect(signIn.status, await signIn.clone().text()).toBe(200);
    expect((await signIn.json()).user.id).toBe(ordinaryUser);
  } finally {
    config.EMAIL_OTP_MODE = mode;
  }
});
it('books the seeded 1,000 KG load once with correct packing and saved gates', async () => {
  const response = await login('vendor', 'buyer-a');
  expect(response.status).toBe(200);
  const { token } = await response.json();
  const headers = {
    Authorization: `Bearer ${token}`,
    'X-VT-App': 'vendor',
    'Content-Type': 'application/json',
    'Idempotency-Key': randomUUID(),
  };
  const body = JSON.stringify({
    buyerBusinessId: judgeId(installation, 'buyer-a'),
    items: [{ lotId: judgeId(installation, 'seller-a:lot'), quantity: 1000 }],
    destination: {
      locationId: judgeId(installation, 'buyer-a:gate'),
      version: 1,
    },
  });
  const book = () =>
    fetch(base + '/api/v1/orders', { method: 'POST', headers, body });
  const booked = await book();
  expect(booked.status, await booked.clone().text()).toBe(201);
  const order = (await booked.json()).data;
  const retry = await book();
  expect(retry.status, await retry.clone().text()).toBe(201);
  expect((await retry.json()).data.id).toBe(order.id);
  const cargo = await adminPool.query(
    'select weight_kg,volume_m3,package_count,origin,destination from app.consignments where order_id=$1',
    [order.id],
  );
  expect(cargo.rows).toHaveLength(1);
  expect(Number(cargo.rows[0].weight_kg)).toBe(1020);
  expect(Number(cargo.rows[0].volume_m3)).toBe(2);
  expect(Number(cargo.rows[0].package_count)).toBe(20);
  expect(cargo.rows[0].origin.sourceLocationId).toBe(
    judgeId(installation, 'seller-a:gate'),
  );
  expect(cargo.rows[0].destination.sourceLocationId).toBe(
    judgeId(installation, 'buyer-a:gate'),
  );
  const other = await login('vendor', 'buyer-b');
  const otherToken = (await other.json()).token;
  const forbidden = await fetch(base + `/api/v1/orders/${order.id}`, {
    headers: { Authorization: `Bearer ${otherToken}`, 'X-VT-App': 'vendor' },
  });
  expect([403, 404]).toContain(forbidden.status);
});
it('revokes a judge session on sign-out', async () => {
  const response = await login('driver', 'driver');
  expect(response.status).toBe(200);
  const { token } = await response.json();
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'X-VT-App': 'driver',
  };
  const signOut = await fetch(base + prefix('driver') + '/sign-out', {
    method: 'POST',
    headers,
    body: '{}',
  });
  expect(signOut.status, await signOut.clone().text()).toBe(200);
  expect((await fetch(base + '/probe', { headers })).status).toBe(401);
});
it('loads the seeded Vendor business and catalogue using only the browser session cookie', async () => {
  const signed = await login('vendor', 'buyer-a');
  expect(signed.status).toBe(200);
  const cookie = signed.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');
  const headers = { Cookie: cookie, 'X-VT-App': 'vendor' };
  const context = await fetch(base + '/api/v1/app-context/vendor', { headers });
  expect(context.status, await context.clone().text()).toBe(200);
  expect((await context.json()).data.context.businessId).toBe(
    judgeId(installation, 'buyer-a'),
  );
  const catalogue = await fetch(base + '/api/v1/lots', { headers });
  expect(catalogue.status, await catalogue.clone().text()).toBe(200);
  const items = (await catalogue.json()).data;
  expect(
    items.some(
      (lot: { id: string }) => lot.id === judgeId(installation, 'seller-a:lot'),
    ),
  ).toBe(true);
});
