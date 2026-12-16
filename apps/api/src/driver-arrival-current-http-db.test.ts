import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { withCurrentAssignedTripFixture } from './testing/current-assigned-trip-http-fixture.js';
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

it('persists arrival once across retries and rejects new observations outside current trip policy', async () => {
  await withCurrentAssignedTripFixture(
    {
      base,
      codeForEmail: (email) => codes.get(email),
      tripStatus: 'ACKNOWLEDGED',
    },
    async (f) => {
      const tripId = f.trip,
        vendorIdentity = await f.loginVendor();
      const api = async (
        method: string,
        path: string,
        options: { identity: typeof f.identity; body?: object },
      ) => {
        const result = await f.request(
          path,
          options.body,
          options.identity,
          method,
        );
        return { ...result, raw: JSON.stringify(result.body) };
      };
      const dataOf = (
        response: { status: number; body: any; raw: string },
        label: string,
      ) => {
        expect(
          response.status,
          `${label}: ${response.raw}`,
        ).toBeGreaterThanOrEqual(200);
        expect(response.status, `${label}: ${response.raw}`).toBeLessThan(300);
        return response.body.data;
      };
      const errorOf = (response: { body: any }) => response.body.error?.code;
      const body = {
        clientEventId: randomUUID(),
        capturedAt: new Date(Date.now() - 60_000).toISOString(),
        position: { latitude: 26.9124, longitude: 75.7873, accuracyM: 12 },
      };
      const path = `/api/v1/driver/trips/${tripId}/arrival`;
      const denied = await api('POST', path, {
        identity: vendorIdentity,
        body,
      });
      expect(denied.status).toBe(403);
      const first = await api('POST', path, { identity: f.identity, body });
      expect(first.status, first.raw).toBe(201);
      const recorded = dataOf(first, 'first arrival');
      expect(recorded).toMatchObject({ tripId, replayed: false });
      const replay = await api('POST', path, { identity: f.identity, body });
      expect(replay.status, replay.raw).toBe(200);
      expect(dataOf(replay, 'arrival replay')).toMatchObject({
        id: recorded.id,
        replayed: true,
      });
      const conflict = await api('POST', path, {
        identity: f.identity,
        body: { ...body, position: { ...body.position, accuracyM: 13 } },
      });
      expect(errorOf(conflict)).toBe('ARRIVAL_EVENT_CONFLICT');
      const wrongStop = await api('POST', path, {
        identity: f.identity,
        body: {
          ...body,
          clientEventId: randomUUID(),
          consignmentId: randomUUID(),
        },
      });
      expect(wrongStop.status).toBe(404);
      const evidence = await db.adminPool.query(
        "select count(*)::int as count from app.trip_events where trip_id=$1 and kind='DRIVER_ARRIVED'",
        [tripId],
      );
      expect(evidence.rows[0].count).toBe(1);
      const stateAfter = await db.adminPool.query(
        'select status from app.trips where id=$1',
        [tripId],
      );
      expect(stateAfter.rows[0].status).toBe('ACKNOWLEDGED');
      await db.adminPool.query(
        "update app.trips set status='IN_PROGRESS' where id=$1",
        [tripId],
      );
      const lateReplay = await api('POST', path, {
        identity: f.identity,
        body,
      });
      expect(lateReplay.status, lateReplay.raw).toBe(200);
      expect(dataOf(lateReplay, 'late arrival replay').id).toBe(recorded.id);
      const oldCapturedAt = new Date(Date.now() - 25 * 3_600_000).toISOString();
      await db.adminPool.query(
        `update app.trip_events set details=jsonb_set(details,'{capturedAt}',to_jsonb($2::text))
     where id=$1`,
        [recorded.id, oldCapturedAt],
      );
      await db.adminPool.query(
        `update app.driver_assignments set acknowledged_at=now()-interval '26 hours'
     where trip_id=$1 and driver_id=$2`,
        [tripId, f.driver],
      );
      const oldReplay = await api('POST', path, {
        identity: f.identity,
        body: { ...body, capturedAt: oldCapturedAt },
      });
      expect(oldReplay.status, oldReplay.raw).toBe(200);
      expect(dataOf(oldReplay, 'old arrival replay').id).toBe(recorded.id);
      const oldNew = await api('POST', path, {
        identity: f.identity,
        body: {
          ...body,
          clientEventId: randomUUID(),
          capturedAt: oldCapturedAt,
        },
      });
      expect(errorOf(oldNew)).toBe('ARRIVAL_TIME_WINDOW');
      const lateNew = await api('POST', path, {
        identity: f.identity,
        body: { ...body, clientEventId: randomUUID() },
      });
      // PR420 permits fresh arrival observations during active on-route travel.
      expect(lateNew.status, lateNew.raw).toBe(201);
      expect(
        (
          await db.adminPool.query('select status from app.trips where id=$1', [
            tripId,
          ])
        ).rows[0].status,
      ).toBe('IN_PROGRESS');
      await db.adminPool.query(
        "update app.trips set status='DELIVERY_PENDING_CONFIRMATION' where id=$1",
        [tripId],
      );
      const terminalNew = await api('POST', path, {
        identity: f.identity,
        body: { ...body, clientEventId: randomUUID() },
      });
      expect(errorOf(terminalNew)).toBe('INVALID_TRIP_STATE');
      const terminalReplay = await api('POST', path, {
        identity: f.identity,
        body: { ...body, capturedAt: oldCapturedAt },
      });
      expect(terminalReplay.status, terminalReplay.raw).toBe(200);
      expect(terminalReplay.body.data.id).toBe(recorded.id);
      expect(
        (
          await db.adminPool.query(
            "select count(*)::int n from app.trip_events where trip_id=$1 and kind='DRIVER_ARRIVED'",
            [tripId],
          )
        ).rows[0].n,
      ).toBe(2);
    },
  );
});
