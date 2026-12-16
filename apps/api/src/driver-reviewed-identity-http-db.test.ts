import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { withCurrentReviewedDriverFixture } from './testing/current-reviewed-driver-http-fixture.js';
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

it('cleans owned reviewed identities and evidence when the downstream case fails', async () => {
  let driver: string | undefined;
  let reviewer: string | undefined;
  let assets: string[] = [];
  const failure = new Error('Controlled downstream fixture failure');
  await expect(
    withCurrentReviewedDriverFixture(
      { base, codeForEmail: (email) => codes.get(email) },
      async (f) => {
        driver = f.driver;
        reviewer = f.reviewer.id;
        assets = f.assets;
        throw failure;
      },
    ),
  ).rejects.toBe(failure);
  expect(driver).toBeDefined();
  expect(reviewer).toBeDefined();
  expect(assets).toHaveLength(2);
  expect(
    (
      await db.adminPool.query('select id from app.drivers where id=$1', [
        driver,
      ])
    ).rows,
  ).toEqual([]);
  expect(
    (
      await db.adminPool.query(
        'select id from better_auth."user" where id=$1',
        [reviewer],
      )
    ).rows,
  ).toEqual([]);
  expect(
    (
      await db.adminPool.query(
        'select driver_asset_id from app.manual_document_reviews where driver_asset_id=any($1::uuid[])',
        [assets],
      )
    ).rows,
  ).toEqual([]);
});
afterAll(async () => {
  if (server)
    await new Promise<void>((resolve) => server.close(() => resolve()));
  await Promise.all([db.pool.end(), db.authPool.end(), db.adminPool.end()]);
});

it('permits work only after real scoped submission, independent manual reviews and explicit final approval', async () => {
  await withCurrentReviewedDriverFixture(
    { base, codeForEmail: (email) => codes.get(email) },
    async (f) => {
      expect(f.identity.id).not.toBe(f.reviewer.id);
      const duty = await f.request(
        '/api/v1/driver/duty-status',
        { dutyStatus: 'on_duty' },
        f.identity,
        'PUT',
      );
      expect(duty.status, JSON.stringify(duty.body)).toBe(200);
      const saved = await db.adminPool.query(
        `select kyc_status,duty_status,verification_revision from app.drivers where id=$1`,
        [f.driver],
      );
      expect(saved.rows[0]).toMatchObject({
        kyc_status: 'APPROVED',
        duty_status: 'on_duty',
        verification_revision: f.approval.revision,
      });
      const reviews = await db.adminPool.query(
        'select reviewer_user_id from app.manual_document_reviews where driver_asset_id=any($1::uuid[])',
        [f.assets],
      );
      expect(reviews.rows).toEqual([
        { reviewer_user_id: f.reviewer.id },
        { reviewer_user_id: f.reviewer.id },
      ]);
    },
  );
});
