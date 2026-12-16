import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { withCurrentReviewedVehicleFixture } from './testing/current-reviewed-vehicle-http-fixture.js';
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

it('requires private complete independent vehicle reviews and invalidates approval for a pending replacement', async () => {
  let vehicle: string | undefined;
  await withCurrentReviewedVehicleFixture(
    { base, codeForEmail: (email) => codes.get(email) },
    async (f) => {
      vehicle = f.vehicle;
      expect(
        (
          await db.adminPool.query(
            'select verification_status,verification_revision,app.manual_vehicle_documents_current(id) ready from app.vehicles where id=$1',
            [f.vehicle],
          )
        ).rows[0],
      ).toMatchObject({
        verification_status: 'VERIFIED',
        verification_revision: f.vehicleApproval.revision,
        ready: true,
      });
      const reviews = await db.adminPool.query(
        'select reviewer_user_id,count(*)::int n from app.manual_document_reviews where vehicle_document_id=any($1::uuid[]) group by reviewer_user_id',
        [f.documents],
      );
      expect(reviews.rows).toEqual([{ reviewer_user_id: f.reviewer.id, n: 4 }]);
      const retired = await f.request(
        `/api/v1/vehicles/${f.vehicle}/demo-verification`,
        {},
        f.fleet,
      );
      expect(retired).toMatchObject({
        status: 410,
        body: { error: { code: 'ADMIN_VERIFICATION_REQUIRED' } },
      });
      const retiredReview = await f.request(
        `/api/v1/documents/${f.documents[0]}/verification`,
        { status: 'VERIFIED' },
        f.fleet,
        'PATCH',
      );
      expect(retiredReview).toMatchObject({
        status: 410,
        body: { error: { code: 'ADMIN_VERIFICATION_REQUIRED' } },
      });
      const replacement = await f.createDocumentIntent(
        'POLLUTION_UNDER_CONTROL',
      );
      expect(replacement.status).toBe('UPLOAD_PENDING');
      const saved = (
        await db.adminPool.query(
          'select verification_status,verification_revision,app.manual_vehicle_documents_current(id) ready from app.vehicles where id=$1',
          [f.vehicle],
        )
      ).rows[0];
      expect(saved).toMatchObject({
        verification_status: 'PENDING',
        ready: false,
      });
      expect(saved.verification_revision).toBeGreaterThan(
        f.vehicleApproval.revision,
      );
      const path = `/platform/verifications/VEHICLE/${f.vehicle}`;
      const current = await f.reviewer.call(path);
      expect(current.body.data.canApprove).toBe(false);
      const blocked = await f.reviewer.call(path, {
        decision: 'APPROVE',
        reason: 'Controlled pending replacement must block',
        expectedRevision: current.body.data.revision,
      });
      expect(blocked).toMatchObject({
        status: 409,
        body: { error: { code: 'VERIFICATION_DOCUMENTS_REQUIRED' } },
      });
    },
  );
  expect(vehicle).toBeDefined();
  expect(
    (
      await db.adminPool.query(
        'select id from app.vehicle_documents where vehicle_id=$1',
        [vehicle],
      )
    ).rows,
  ).toEqual([]);
  expect(
    (
      await db.adminPool.query('select id from app.vehicles where id=$1', [
        vehicle,
      ])
    ).rows,
  ).toEqual([]);
});
