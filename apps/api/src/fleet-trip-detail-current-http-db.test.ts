import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
import { withCurrentTripCargoFixture } from './testing/current-trip-cargo-http-fixture.js';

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

it('returns the owning Fleet saved route, exact cargo allocation and stop-specific contacts without exposing it to another Fleet', async () => {
  await withCurrentTripCargoFixture(
    { base, codeForEmail: (email) => codes.get(email) },
    async ({ fleet: f, cargo }) => {
      // Explicit downstream read fixture, not proof of route calculation or dispatch.
      const origin = {
        city: 'Controlled pickup',
        contactName: 'Pickup contact',
        contactPhone: '+919876543210',
        contactRole: 'SELLER_PICKUP',
        contactSource: 'BOOKING_OVERRIDE',
        contactPhoneVerification: 'UNVERIFIED',
      };
      const destination = {
        city: 'Controlled drop',
        contactName: 'Delivery contact',
        contactPhone: '+919876543211',
        contactRole: 'BUYER_DELIVERY',
        contactSource: 'BOOKING_OVERRIDE',
        contactPhoneVerification: 'UNVERIFIED',
      };
      try {
        await db.adminPool.query(
          'update app.consignments set origin=$2::jsonb,destination=$3::jsonb where id=$1',
          [cargo, JSON.stringify(origin), JSON.stringify(destination)],
        );
        const stops = await db.adminPool.query(
          `insert into app.route_stops(trip_id,sequence,kind,address) values($1,0,'PICKUP',$2::jsonb),($1,1,'DROP',$3::jsonb) returning id,sequence`,
          [f.trip, JSON.stringify(origin), JSON.stringify(destination)],
        );
        const pickup = stops.rows.find((s) => s.sequence === 0)!.id as string;
        const drop = stops.rows.find((s) => s.sequence === 1)!.id as string;
        const leg = (
          await db.adminPool.query(
            `insert into app.route_legs(trip_id,sequence,from_stop_id,to_stop_id,distance_m,cost_minor,source) values($1,0,$2,$3,12345,12300,'CONTROLLED_TEST_FIXTURE') returning id`,
            [f.trip, pickup, drop],
          )
        ).rows[0].id as string;
        await db.adminPool.query(
          'insert into app.trip_leg_consignments(leg_id,consignment_id,allocated_minor) values($1,$2,12300)',
          [leg, cargo],
        );
        const response = await f.request(
          `/api/v1/trips/${f.trip}`,
          undefined,
          f.fleet,
          'GET',
        );
        expect(response.status, JSON.stringify(response.body)).toBe(200);
        const detail = response.body.data;
        expect(detail.id).toBe(f.trip);
        for (const key of [
          'consignments',
          'stops',
          'legs',
          'assignments',
          'events',
        ])
          expect(Array.isArray(detail[key]), key).toBe(true);
        expect(detail.consignments).toHaveLength(1);
        expect(detail.consignments[0].id).toBe(cargo);
        expect(detail.stops).toHaveLength(2);
        expect(detail.legs).toHaveLength(1);
        expect(detail.legs[0]).toMatchObject({
          id: leg,
          from_stop_id: pickup,
          to_stop_id: drop,
          allocations: [{ consignmentId: cargo, allocatedMinor: '12300' }],
        });
        expect(detail.stops.map((s: { id: string }) => s.id)).toEqual([
          pickup,
          drop,
        ]);
        expect(detail.stops[0].contactCandidates).toEqual([
          {
            consignmentId: cargo,
            contact: expect.objectContaining({
              contactName: origin.contactName,
              contactPhone: origin.contactPhone,
              contactRole: 'SELLER_PICKUP',
            }),
          },
        ]);
        expect(detail.stops[1].contactCandidates).toEqual([
          {
            consignmentId: cargo,
            contact: expect.objectContaining({
              contactName: destination.contactName,
              contactPhone: destination.contactPhone,
              contactRole: 'BUYER_DELIVERY',
            }),
          },
        ]);
        expect(detail.assignments).toHaveLength(1);
        expect(detail.assignments[0]).toMatchObject({
          driver_id: f.driver,
          vehicle_id: f.vehicle,
          status: 'ACKNOWLEDGED',
        });
        const outsider = await f.loginFleet();
        await f.createFleet(outsider);
        const denied = await f.request(
          `/api/v1/trips/${f.trip}`,
          undefined,
          outsider,
          'GET',
        );
        expect(denied.status).toBe(404);
      } finally {
        await db.adminPool.query(
          'delete from app.trip_leg_consignments where leg_id in (select id from app.route_legs where trip_id=$1)',
          [f.trip],
        );
        await db.adminPool.query(
          'delete from app.route_legs where trip_id=$1',
          [f.trip],
        );
        await db.adminPool.query(
          'delete from app.route_stops where trip_id=$1',
          [f.trip],
        );
      }
    },
  );
});
