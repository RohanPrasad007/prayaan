import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { withCurrentDriverFixture } from './testing/current-driver-http-fixture.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';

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

const withDriver = (run: Parameters<typeof withCurrentDriverFixture>[1]) =>
  withCurrentDriverFixture(
    { base, codeForEmail: (email) => codes.get(email) },
    run,
  );

it('exhausts exactly five activation attempts under six concurrent email challenges and rejects the correct code afterward', async () => {
  await withDriver(async (f) => {
    const wrong = (f.code[0] === 'A' ? 'B' : 'A') + f.code.slice(1);
    const replies = await Promise.all(
      Array.from({ length: 6 }, () =>
        f.request('/api/v1/driver/activation-challenge', {
          email: f.email,
          code: wrong,
        }),
      ),
    );
    for (const reply of replies)
      expect(reply).toMatchObject({
        status: 403,
        body: { error: { code: 'INVALID_ACTIVATION' } },
      });
    expect(
      await f.request('/api/v1/driver/activation-challenge', {
        email: f.email,
        code: f.code,
      }),
    ).toMatchObject({
      status: 403,
      body: { error: { code: 'INVALID_ACTIVATION' } },
    });
    const saved = await db.adminPool.query(
      'select attempts,consumed_at from app.driver_activation_codes where driver_id=$1',
      [f.driver],
    );
    expect(saved.rows).toEqual([{ attempts: 5, consumed_at: null }]);
    const driver = await db.adminPool.query(
      'select status,auth_user_id from app.drivers where id=$1',
      [f.driver],
    );
    expect(driver.rows[0]).toEqual({
      status: 'PENDING_ACTIVATION',
      auth_user_id: null,
    });
  });
});

it('activates only the scoped Driver email session once while keeping independent KYC approval mandatory', async () => {
  await withDriver(async (f) => {
    expect(
      (
        await f.request('/api/v1/driver/activation-challenge', {
          email: f.email,
          code: f.code,
        })
      ).status,
    ).toBe(200);
    expect(
      (await f.request('/api/v1/driver/activate', { code: f.code }, f.fleet))
        .status,
    ).toBe(403);
    const identity = await f.loginDriver();
    const activated = await f.request(
      '/api/v1/driver/activate',
      { code: f.code },
      identity,
    );
    expect(activated.status, JSON.stringify(activated.body)).toBe(200);
    expect(activated.body.data).toMatchObject({
      id: f.driver,
      status: 'ACTIVE',
      kyc_status: 'PENDING',
    });
    expect(
      (await f.request('/api/v1/driver/activate', { code: f.code }, identity))
        .status,
    ).toBe(403);
    const duty = await f.request(
      '/api/v1/driver/duty-status',
      { dutyStatus: 'on_duty' },
      identity,
      'PUT',
    );
    expect(duty).toMatchObject({
      status: 403,
      body: { error: { code: 'KYC_REQUIRED' } },
    });
    const state = await db.adminPool.query(
      `select d.auth_user_id,d.kyc_status,
      (select count(*)::int from app.driver_sessions s where s.driver_id=d.id and s.active) as sessions,
      (select count(*)::int from app.driver_activation_codes c where c.driver_id=d.id and c.consumed_at is not null) as consumed
      from app.drivers d where d.id=$1`,
      [f.driver],
    );
    expect(state.rows[0]).toEqual({
      auth_user_id: identity.id,
      kyc_status: 'PENDING',
      sessions: 1,
      consumed: 1,
    });
  });
});
