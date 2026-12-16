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

it('replays current scoped GPS batches once, preserves privacy and enforces capture-time retention and delivery cutoff', async () => {
  await withCurrentAssignedTripFixture(
    { base, codeForEmail: (email) => codes.get(email) },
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
      const event = {
        clientEventId: randomUUID(),
        latitude: 26.912412345,
        longitude: 75.787312345,
        accuracyM: 12.345,
        capturedAt: new Date(Date.now() - 60_000).toISOString(),
      };
      const body = { events: [event] };
      const first = dataOf(
        await api('POST', `/api/v1/driver/trips/${tripId}/location/batch`, {
          identity: f.identity,
          body,
        }),
        'first location batch',
      );
      expect(first).toMatchObject({
        acceptedCount: 1,
        insertedCount: 1,
        replayedCount: 0,
      });
      const replay = dataOf(
        await api('POST', `/api/v1/driver/trips/${tripId}/location/batch`, {
          identity: f.identity,
          body,
        }),
        'replayed location batch',
      );
      expect(replay).toMatchObject({
        acceptedCount: 1,
        insertedCount: 0,
        replayedCount: 1,
      });
      const mismatch = await api(
        'POST',
        `/api/v1/driver/trips/${tripId}/location/batch`,
        {
          identity: f.identity,
          body: { events: [{ ...event, latitude: 27 }] },
        },
      );
      expect(mismatch.status).toBe(409);
      const fleet = dataOf(
        await api('GET', `/api/v1/trips/${tripId}/location`, {
          identity: f.fleet,
        }),
        'fleet location',
      );
      expect((fleet.latest as Record<string, unknown>).driver_id).toBe(
        f.driver,
      );
      const driver = dataOf(
        await api('GET', `/api/v1/driver/trips/${tripId}/location`, {
          identity: f.identity,
        }),
        'driver location',
      );
      expect(driver.stale).toBe(false);
      const oldCapturedAt = new Date(Date.now() - 25 * 3_600_000).toISOString();
      await db.adminPool.query(
        `update app.driver_location_pings
     set captured_at=$2,expires_at=$2::timestamptz+interval '168 hours'
     where client_event_id=$1`,
        [event.clientEventId, oldCapturedAt],
      );
      await db.adminPool.query(
        `update app.driver_assignments set acknowledged_at=now()-interval '26 hours'
     where trip_id=$1 and driver_id=$2`,
        [tripId, f.driver],
      );
      const oldReplay = dataOf(
        await api('POST', `/api/v1/driver/trips/${tripId}/location/batch`, {
          identity: f.identity,
          body: { events: [{ ...event, capturedAt: oldCapturedAt }] },
        }),
        'old location replay',
      );
      expect(oldReplay).toMatchObject({ insertedCount: 0, replayedCount: 1 });
      const oldNew = await api(
        'POST',
        `/api/v1/driver/trips/${tripId}/location/batch`,
        {
          identity: f.identity,
          body: {
            events: [
              {
                ...event,
                clientEventId: randomUUID(),
                capturedAt: oldCapturedAt,
              },
            ],
          },
        },
      );
      expect(errorOf(oldNew)).toBe('LOCATION_TIME_WINDOW');
      const vendor = await api('GET', `/api/v1/trips/${tripId}/location`, {
        identity: vendorIdentity,
      });
      expect(vendor.status).toBe(404);
      const submitted = await db.adminPool.query(
        `insert into app.trip_events (trip_id,actor_user_id,kind)
     values ($1,$2,'DELIVERY_SUBMITTED') returning created_at`,
        [tripId, f.fleet.id],
      );
      await db.adminPool.query(
        "update app.trips set status='DELIVERY_PENDING_CONFIRMATION' where id=$1",
        [tripId],
      );
      const submittedAt = new Date(submitted.rows[0].created_at).getTime();
      const offlineEvent = {
        ...event,
        clientEventId: randomUUID(),
        capturedAt: new Date(submittedAt - 1000).toISOString(),
      };
      const offline = dataOf(
        await api('POST', `/api/v1/driver/trips/${tripId}/location/batch`, {
          identity: f.identity,
          body: { events: [offlineEvent] },
        }),
        'offline pre-delivery location',
      );
      expect(offline.insertedCount).toBe(1);
      const retained = await db.adminPool.query(
        'select captured_at,received_at,expires_at from app.driver_location_pings where client_event_id=$1',
        [offlineEvent.clientEventId],
      );
      expect(
        new Date(retained.rows[0].expires_at).getTime() -
          new Date(retained.rows[0].captured_at).getTime(),
      ).toBe(7 * 24 * 60 * 60_000);
      const afterDelivery = await api(
        'POST',
        `/api/v1/driver/trips/${tripId}/location/batch`,
        {
          identity: f.identity,
          body: {
            events: [
              {
                ...event,
                clientEventId: randomUUID(),
                capturedAt: new Date(submittedAt + 1000).toISOString(),
              },
            ],
          },
        },
      );
      expect(errorOf(afterDelivery)).toBe('LOCATION_AFTER_DELIVERY');
    },
  );
});
