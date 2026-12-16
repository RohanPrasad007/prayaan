import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
import { withCurrentCommerceFixture } from './testing/current-commerce-http-fixture.js';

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
const fixture = (run: Parameters<typeof withCurrentCommerceFixture>[1]) =>
  withCurrentCommerceFixture(
    { base, codeForEmail: (email) => codes.get(email) },
    run,
  );

it('preserves unit and subscription contracts and keeps Vendor notification reads account-wide and private', async () => {
  await fixture(async (f) => {
    const units = await f.api('GET', '/reference/units');
    expect(units.status).toBe(200);
    const rows = units.body.data as Array<{
      code: string;
      to_base_factor: string;
    }>;
    expect(Number(rows.find((r) => r.code === 'MT')?.to_base_factor)).toBe(
      1000,
    );
    expect(Number(rows.find((r) => r.code === 'QUINTAL')?.to_base_factor)).toBe(
      100,
    );
    const subscription = await f.api(
      'GET',
      `/subscriptions/current?businessId=${f.businesses[1]}`,
    );
    expect(subscription.status, JSON.stringify(subscription.body)).toBe(200);
    expect(subscription.body.data.hasActiveSubscription).toBe(false);
    expect(subscription.body.data.priceChangeQuota).toMatchObject({
      limit: 2,
      used: 0,
      remaining: 2,
    });
    expect(
      (
        await f.api(
          'GET',
          `/subscriptions/current?businessId=${f.businesses[1]}`,
          undefined,
          2,
        )
      ).status,
    ).toBe(403);
    const notices = await db.adminPool.query(
      "insert into app.notifications(auth_user_id,kind,payload) values ($1,'TEST',$3),($1,'TEST',$3),($2,'TEST',$3) returning id,auth_user_id",
      [
        f.users[1]!.id,
        f.users[2]!.id,
        JSON.stringify({
          title: 'Controlled account notice',
          actionUrl: '/orders',
        }),
      ],
    );
    const own = notices.rows
      .filter((r) => r.auth_user_id === f.users[1]!.id)
      .map((r) => r.id as string);
    const foreign = notices.rows.find((r) => r.auth_user_id === f.users[2]!.id)!
      .id as string;
    const inbox = await f.api('GET', '/notifications');
    expect(inbox.status).toBe(200);
    expect(inbox.body.unreadCount).toBe(2);
    expect(inbox.body.data.map((r: { id: string }) => r.id).sort()).toEqual(
      [...own].sort(),
    );
    expect((await f.api('POST', `/notifications/${foreign}/read`)).status).toBe(
      404,
    );
    expect(
      (await f.api('POST', `/notifications/${own[0]}/read`, undefined, 2))
        .status,
    ).toBe(404);
    const read = await f.api('POST', `/notifications/${own[0]}/read`);
    expect(read.status).toBe(200);
    expect(read.body.data.read_at).toBeTruthy();
    expect((await f.api('GET', '/notifications')).body.unreadCount).toBe(1);
    const replay = await f.api('POST', `/notifications/${own[0]}/read`);
    expect(replay.body.data.read_at).toBe(read.body.data.read_at);
    const all = await f.api('POST', '/notifications/read-all');
    expect(all.status).toBe(200);
    expect(all.body.data.updatedCount).toBe(1);
    expect((await f.api('GET', '/notifications')).body.unreadCount).toBe(0);
    expect(
      (await f.api('POST', '/notifications/read-all')).body.data.updatedCount,
    ).toBe(0);
    expect(
      (await f.api('GET', '/notifications', undefined, 2)).body.unreadCount,
    ).toBe(1);
    const saved = await db.adminPool.query(
      'select read_at from app.notifications where id=$1',
      [foreign],
    );
    expect(saved.rows[0].read_at).toBeNull();
  });
});
