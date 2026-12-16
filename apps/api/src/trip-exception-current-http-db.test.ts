import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
import { withCurrentAssignedTripFixture } from './testing/current-assigned-trip-http-fixture.js';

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

it('blocks breakdown delivery and resolution until a different replacement truck is acknowledged, then persists the Fleet resolution', async () => {
  await withCurrentAssignedTripFixture(
    { base, codeForEmail: (email) => codes.get(email) },
    async (f) => {
      try {
        const reportBody = {
          kind: 'BREAKDOWN',
          description:
            'Controlled vehicle engine failure during the assigned trip.',
        };
        const reportPath = `/api/v1/driver/trips/${f.trip}/exceptions`;
        const reportKey = randomUUID();
        const reported = await f.request(
          reportPath,
          reportBody,
          f.identity,
          'POST',
          reportKey,
        );
        expect(reported.status, JSON.stringify(reported.body)).toBe(201);
        const incident = reported.body.data;
        expect(incident).toMatchObject({
          trip_id: f.trip,
          driver_id: f.driver,
          kind: 'BREAKDOWN',
          status: 'OPEN',
        });
        const replay = await f.request(
          reportPath,
          reportBody,
          f.identity,
          'POST',
          reportKey,
        );
        expect(replay.status).toBe(201);
        expect(replay.body.data.id).toBe(incident.id);
        const blocked = await f.request(
          `/api/v1/driver/trips/${f.trip}/deliver`,
          { evidenceId: randomUUID() },
          f.identity,
        );
        expect(blocked.status).toBe(409);
        expect(blocked.body.error.code).toBe('TRIP_EXCEPTION_OPEN');
        const resolvePath = `/api/v1/trips/${f.trip}/exceptions/${incident.id}/resolve`;
        const note = {
          note: 'Replacement truck acknowledged and controlled cargo transfer recorded.',
        };
        const premature = await f.request(resolvePath, note, f.fleet);
        expect(premature.status).toBe(409);
        expect(premature.body.error.code).toBe('REPLACEMENT_REQUIRED');
        // Explicit saved replacement state isolates the exception-resolution guard.
        // This is not a test of reassign, approval, resource reservation or ACK APIs.
        await db.adminPool.query(
          "update app.driver_assignments set status='REPLACED' where trip_id=$1 and status='ACKNOWLEDGED'",
          [f.trip],
        );
        const replacement = (
          await db.adminPool.query(
            `insert into app.driver_assignments(trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,assigned_by) values($1,$2,$3,'PENDING_ACK',now()+interval '1 hour',$4) returning id`,
            [f.trip, f.driver, f.vehicle, f.fleet.id],
          )
        ).rows[0].id as string;
        const pending = await f.request(resolvePath, note, f.fleet);
        expect(pending.status).toBe(409);
        expect(pending.body.error.code).toBe('REPLACEMENT_REQUIRED');
        await db.adminPool.query(
          "update app.driver_assignments set status='ACKNOWLEDGED',acknowledged_at=now() where id=$1",
          [replacement],
        );
        const unchangedTruck = await f.request(resolvePath, note, f.fleet);
        expect(unchangedTruck.status).toBe(409);
        expect(unchangedTruck.body.error.code).toBe('REPLACEMENT_REQUIRED');
        const vehicle = await f.createVehicle();
        await db.adminPool.query(
          'update app.driver_assignments set vehicle_id=$2 where id=$1',
          [replacement, vehicle],
        );
        const key = randomUUID();
        const resolved = await f.request(
          resolvePath,
          note,
          f.fleet,
          'POST',
          key,
        );
        expect(resolved.status, JSON.stringify(resolved.body)).toBe(200);
        expect(resolved.body.data).toMatchObject({
          id: incident.id,
          status: 'RESOLVED',
          resolution_note: note.note,
          resolved_by_auth_user_id: f.fleet.id,
        });
        const resolvedReplay = await f.request(
          resolvePath,
          note,
          f.fleet,
          'POST',
          key,
        );
        expect(resolvedReplay.status).toBe(200);
        expect(resolvedReplay.body.data.id).toBe(incident.id);
        const list = await f.request(
          `/api/v1/trips/${f.trip}/exceptions`,
          undefined,
          f.fleet,
          'GET',
        );
        expect(list.status).toBe(200);
        expect(list.body.data).toHaveLength(1);
        expect(list.body.data[0]).toMatchObject({
          id: incident.id,
          status: 'RESOLVED',
        });
        const saved = await db.adminPool.query(
          'select status,resolution_note,resolved_by_auth_user_id,resolved_at from app.trip_exceptions where trip_id=$1',
          [f.trip],
        );
        expect(saved.rows).toHaveLength(1);
        expect(saved.rows[0]).toMatchObject({
          status: 'RESOLVED',
          resolution_note: note.note,
          resolved_by_auth_user_id: f.fleet.id,
        });
        expect(saved.rows[0].resolved_at).not.toBeNull();
        const events = await db.adminPool.query(
          "select kind from app.trip_events where trip_id=$1 and kind in ('TRIP_EXCEPTION_REPORTED','TRIP_EXCEPTION_RESOLVED') order by created_at",
          [f.trip],
        );
        expect(events.rows.map((r) => r.kind)).toEqual([
          'TRIP_EXCEPTION_REPORTED',
          'TRIP_EXCEPTION_RESOLVED',
        ]);
      } finally {
        await db.adminPool.query(
          'delete from app.trip_exceptions where trip_id=$1',
          [f.trip],
        );
      }
    },
  );
});
