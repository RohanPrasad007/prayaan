import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
import { withCurrentDriverFixture } from './testing/current-driver-http-fixture.js';

const codes = vi.hoisted(() => new Map<string, string>());
vi.mock('./email-otp-delivery.js', () => ({
  sendEmailOtp: vi.fn(async (email: string, code: string) => {
    codes.set(email, code);
  }),
}));
let server: Server;
let base: string;
beforeAll(async () => {
  assertIsolatedAdminFixture();
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  if (server)
    await new Promise<void>((resolve) => server.close(() => resolve()));
  await Promise.all([db.pool.end(), db.authPool.end(), db.adminPool.end()]);
});
type DriverFixture = Parameters<
  Parameters<typeof withCurrentDriverFixture>[1]
>[0];
const fixture = (run: Parameters<typeof withCurrentDriverFixture>[1]) =>
  withCurrentDriverFixture(
    { base, codeForEmail: (email) => codes.get(email) },
    run,
  );
async function activate(f: DriverFixture) {
  expect(
    (
      await f.request('/api/v1/driver/activation-challenge', {
        email: f.email,
        code: f.code,
      })
    ).status,
  ).toBe(200);
  const driver = await f.loginDriver();
  const response = await f.request(
    '/api/v1/driver/activate',
    { code: f.code },
    driver,
  );
  expect(response.status, JSON.stringify(response.body)).toBe(200);
  expect(response.body.data.kyc_status).toBe('PENDING');
  return driver;
}

it('records one SOS fanout on replay for active Fleet members only, even while independent KYC is pending', async () => {
  await fixture(async (f) => {
    const active = await f.loginFleet(),
      suspended = await f.loginFleet(),
      outsider = await f.loginFleet();
    for (const [user, status] of [
      [active.id, 'ACTIVE'],
      [suspended.id, 'SUSPENDED'],
    ] as const) {
      await db.adminPool.query(
        "insert into app.business_memberships(business_id,auth_user_id,role,status) values($1,$2,'MEMBER',$3)",
        [f.business, user, status],
      );
    }
    const driver = await activate(f);
    const key = randomUUID();
    const alert = await f.request(
      '/api/v1/driver/sos',
      {},
      driver,
      'POST',
      key,
    );
    expect(alert.status, JSON.stringify(alert.body)).toBe(201);
    expect(alert.body.data.recipientCount).toBe(2);
    expect(alert.body.data.recordedAt).toEqual(expect.any(String));
    expect(
      await f.request('/api/v1/driver/sos', {}, driver, 'POST', key),
    ).toEqual(alert);
    expect((await f.request('/api/v1/driver/sos', {}, f.fleet)).status).toBe(
      403,
    );
    const notices = await db.adminPool.query(
      "select auth_user_id,payload from app.notifications where kind='DRIVER_SOS' and payload->>'driverId'=$1",
      [f.driver],
    );
    expect(notices.rows.map((row) => row.auth_user_id).sort()).toEqual(
      [f.fleet.id, active.id].sort(),
    );
    expect(
      notices.rows.every(
        (row) =>
          row.payload.entityId === f.driver && row.payload.location === null,
      ),
    ).toBe(true);
    expect(
      notices.rows.some(
        (row) =>
          row.auth_user_id === suspended.id || row.auth_user_id === outsider.id,
      ),
    ).toBe(false);
    const inbox = await f.request(
      `/api/v1/fleet-businesses/${f.business}/notifications`,
      undefined,
      active,
      'GET',
    );
    expect(inbox.status).toBe(200);
    expect(inbox.body.data).toHaveLength(1);
    expect(inbox.body.unreadCount).toBe(1);
  });
});

it('scopes actual SOS inbox/read-one/read-all to Fleet A while keeping Fleet B and a separate account isolated', async () => {
  await fixture(async (f) => {
    const businessB = await f.createFleet();
    const dispatcher = await f.loginFleet();
    await db.adminPool.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$3,'MEMBER'),($2,$3,'MEMBER')",
      [f.business, businessB, dispatcher.id],
    );
    const outsider = await f.loginFleet();
    const driver = await activate(f);
    expect(
      (await f.request('/api/v1/driver/sos', {}, driver, 'POST', randomUUID()))
        .status,
    ).toBe(201);
    const rows = await db.adminPool.query(
      "select id from app.notifications where auth_user_id=$1 and kind='DRIVER_SOS' and payload->>'driverId'=$2",
      [dispatcher.id, f.driver],
    );
    const sos = rows.rows[0].id as string;
    // A separate controlled B notice proves that clearing A cannot clear B.
    const other = randomUUID();
    await db.adminPool.query(
      "insert into app.notifications(id,auth_user_id,kind,payload) values($1,$2,'TEST','{}')",
      [other, dispatcher.id],
    );
    await db.adminPool.query(
      'insert into app.fleet_notification_inbox(notification_id,fleet_business_id) values($1,$2)',
      [other, businessB],
    );
    const list = (business: string) =>
      f.request(
        `/api/v1/fleet-businesses/${business}/notifications`,
        undefined,
        dispatcher,
        'GET',
      );
    const a = await list(f.business),
      b = await list(businessB);
    expect(a.body.data.map((n: { id: string }) => n.id)).toEqual([sos]);
    expect(b.body.data.map((n: { id: string }) => n.id)).toEqual([other]);
    expect(a.body.unreadCount).toBe(1);
    expect(b.body.unreadCount).toBe(1);
    expect(
      (
        await f.request(
          `/api/v1/fleet-businesses/${businessB}/notifications/${sos}/read`,
          { read: true },
          dispatcher,
          'PATCH',
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await f.request(
          `/api/v1/fleet-businesses/${f.business}/notifications`,
          undefined,
          outsider,
          'GET',
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await f.request(
          `/api/v1/fleet-businesses/${businessB}/notifications`,
          undefined,
          outsider,
          'GET',
        )
      ).status,
    ).toBe(403);
    const readOne = await f.request(
      `/api/v1/fleet-businesses/${f.business}/notifications/${sos}/read`,
      { read: true },
      dispatcher,
      'PATCH',
    );
    expect(readOne.status, JSON.stringify(readOne.body)).toBe(200);
    expect((await list(f.business)).body.unreadCount).toBe(0);
    expect((await list(businessB)).body.unreadCount).toBe(1);
    expect(
      (await f.request('/api/v1/driver/sos', {}, driver, 'POST', randomUUID()))
        .status,
    ).toBe(201);
    expect((await list(f.business)).body.unreadCount).toBe(1);
    const cleared = await f.request(
      `/api/v1/fleet-businesses/${f.business}/notifications/read-all`,
      {},
      dispatcher,
    );
    expect(cleared).toMatchObject({
      status: 200,
      body: { data: { updatedCount: 1 } },
    });
    expect((await list(f.business)).body.unreadCount).toBe(0);
    expect((await list(businessB)).body.unreadCount).toBe(1);
    const saved = await db.adminPool.query(
      'select read_at from app.notifications where id=any($1::uuid[]) order by id',
      [[sos, other]],
    );
    expect(saved.rows).toEqual([{ read_at: null }, { read_at: null }]);
  });
});

it('stores reported fresh GPS only and never fabricates a location for stale or future SOS reports', async () => {
  await fixture(async (f) => {
    const driver = await activate(f);
    for (const offset of [0, -360_000, 120_000]) {
      const location = {
        latitude: 19.1,
        longitude: 72.9,
        accuracyMeters: 14,
        capturedAt: new Date(Date.now() + offset).toISOString(),
      };
      const result = await f.request(
        '/api/v1/driver/sos',
        { location },
        driver,
        'POST',
        randomUUID(),
      );
      expect(result.status, JSON.stringify(result.body)).toBe(201);
      const notice = await db.adminPool.query(
        "select payload from app.notifications where auth_user_id=$1 and payload->>'driverId'=$2 order by created_at desc,id desc limit 1",
        [f.fleet.id, f.driver],
      );
      expect(notice.rows[0].payload.location).toEqual(
        offset === 0 ? location : null,
      );
    }
  });
});
