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
afterAll(async () => {
  if (server)
    await new Promise<void>((resolve) => server.close(() => resolve()));
  await Promise.all([db.pool.end(), db.authPool.end(), db.adminPool.end()]);
});

it('persists an owner-only standing vehicle before any trip and refuses a second Driver claim', async () => {
  await withCurrentReviewedDriverFixture(
    { base, codeForEmail: (email) => codes.get(email) },
    async (f) => {
      const vehicle = await f.createVehicle();
      const secondDriver = await f.createDriver();
      const outsider = await f.loginFleet();
      await f.createFleet(outsider);
      const path = `/api/v1/drivers/${f.driver}/standing-vehicle`;
      const denied = await f.request(
        path,
        { vehicleId: vehicle },
        outsider,
        'PATCH',
      );
      expect(denied.status, JSON.stringify(denied.body)).toBe(404);
      expect(
        (
          await db.adminPool.query(
            'select assigned_vehicle_id from app.drivers where id=$1',
            [f.driver],
          )
        ).rows[0].assigned_vehicle_id,
      ).toBeNull();
      const assigned = await f.request(
        path,
        { vehicleId: vehicle },
        f.fleet,
        'PATCH',
      );
      expect(assigned.status, JSON.stringify(assigned.body)).toBe(200);
      expect(assigned.body.data.assigned_vehicle_id).toBe(vehicle);
      const duty = await f.request(
        '/api/v1/driver/duty-status',
        { dutyStatus: 'on_duty' },
        f.identity,
        'PUT',
      );
      expect(duty.status, JSON.stringify(duty.body)).toBe(200);
      const dashboard = await f.request(
        '/api/v1/driver/dashboard',
        undefined,
        f.identity,
        'GET',
      );
      expect(dashboard.status, JSON.stringify(dashboard.body)).toBe(200);
      expect(dashboard.body.data.driver).toMatchObject({
        status: 'ACTIVE',
        dutyStatus: 'on_duty',
      });
      expect(dashboard.body.data.displayVehicle).toMatchObject({
        id: vehicle,
        source: 'STANDING_ASSIGNMENT',
      });
      expect(dashboard.body.data.activeAssignment).toBeNull();
      const duplicate = await f.request(
        `/api/v1/drivers/${secondDriver}/standing-vehicle`,
        { vehicleId: vehicle },
        f.fleet,
        'PATCH',
      );
      expect(duplicate.status, JSON.stringify(duplicate.body)).toBe(409);
      const saved = await db.adminPool.query(
        'select id,assigned_vehicle_id from app.drivers where id=any($1::uuid[]) order by id',
        [[f.driver, secondDriver]],
      );
      expect(saved.rows).toHaveLength(2);
      expect(
        saved.rows.find((r) => r.id === f.driver).assigned_vehicle_id,
      ).toBe(vehicle);
      expect(
        saved.rows.find((r) => r.id === secondDriver).assigned_vehicle_id,
      ).toBeNull();
      expect(
        (
          await db.adminPool.query(
            'select count(*)::int n from app.driver_assignments where driver_id=any($1::uuid[])',
            [[f.driver, secondDriver]],
          )
        ).rows[0].n,
      ).toBe(0);
    },
  );
});
