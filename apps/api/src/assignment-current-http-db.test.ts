import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
import { withCurrentTripCargoFixture } from './testing/current-trip-cargo-http-fixture.js';

const controls = vi.hoisted(() => ({
  codes: new Map<string, string>(),
  trip: undefined as string | undefined,
  wait: undefined as undefined | (() => Promise<void>),
}));
vi.mock('./email-otp-delivery.js', () => ({
  sendEmailOtp: vi.fn(async (email: string, code: string) => {
    controls.codes.set(email, code);
  }),
}));
vi.mock('./db.js', async (original) => {
  const actual = await original<typeof import('./db.js')>();
  return {
    ...actual,
    transaction: async (run: Parameters<typeof actual.transaction>[0]) =>
      actual.transaction(async (client) =>
        run(
          new Proxy(client, {
            get(target, key) {
              if (key === 'query')
                return async (sql: string, values?: unknown[]) => {
                  if (
                    typeof sql === 'string' &&
                    sql.replace(/\s+/g, ' ').trim() ===
                      'select * from app.trips where id=$1 for update' &&
                    values?.[0] === controls.trip
                  )
                    await controls.wait?.();
                  return target.query(sql, values);
                };
              const value = Reflect.get(target, key);
              return typeof value === 'function' ? value.bind(target) : value;
            },
          }),
        ),
      ),
  };
});
let server: Server, base: string;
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

it('creates one enriched assignment and reservation pair when two current Fleet transactions contend for the same planned trip', async () => {
  await withCurrentTripCargoFixture(
    { base, codeForEmail: (email) => controls.codes.get(email) },
    async ({ fleet: f, commerce: c, cargo }) => {
      try {
        const subscription = await f.request(
          '/api/v1/subscriptions/demo',
          { businessId: f.business, method: 'NEFT_SIMULATED' },
          f.fleet,
          'POST',
          randomUUID(),
        );
        expect(subscription.status, JSON.stringify(subscription.body)).toBe(
          201,
        );
        // The shared read fixture seeds an ACK. Remove it completely before the
        // actual assignment race; zero rows and a distinct new ID prove creation.
        const previous = (
          await db.adminPool.query(
            'select id from app.driver_assignments where trip_id=$1',
            [f.trip],
          )
        ).rows.map((r) => r.id);
        await db.adminPool.query(
          'delete from app.driver_assignments where trip_id=$1',
          [f.trip],
        );
        await db.adminPool.query(
          "update app.trips set status='PLANNED',planned_vehicle_id=$2,planned_start_at=now()+interval '2 hours',planned_end_at=now()+interval '8 hours' where id=$1",
          [f.trip, f.vehicle],
        );
        expect(
          (
            await db.adminPool.query(
              'select count(*)::int n from app.driver_assignments where trip_id=$1',
              [f.trip],
            )
          ).rows[0].n,
        ).toBe(0);
        const duty = await f.request(
          '/api/v1/driver/duty-status',
          { dutyStatus: 'on_duty' },
          f.identity,
          'PUT',
        );
        expect(duty.status, JSON.stringify(duty.body)).toBe(200);
        // Canonical saved gates, downstream route/claim state. This does not test
        // the road provider, route-planning endpoint or request creation again.
        const origin = (
          await db.adminPool.query(
            'select origin_location from app.product_lots where id=$1',
            [c.lot],
          )
        ).rows[0].origin_location;
        const gate = (
          await db.adminPool.query(
            'select * from app.business_location_versions where location_id=$1 and version=1',
            [c.locations[1]],
          )
        ).rows[0];
        const destination = {
          city: gate.city,
          address: gate.address_line,
          pincode: gate.pin_code,
          latitude: Number(gate.latitude),
          longitude: Number(gate.longitude),
          sourceLocationId: c.locations[1],
          sourceLocationVersion: 1,
        };
        await db.adminPool.query(
          'update app.consignments set origin=$2::jsonb,destination=$3::jsonb,weight_kg=1000,volume_m3=5 where id=$1',
          [cargo, JSON.stringify(origin), JSON.stringify(destination)],
        );
        const request = (
          await db.adminPool.query(
            "insert into app.transport_requests(public_ref,consignment_id,owner_business_id,status) values($1,$2,$3,'ASSIGNED') returning id,public_ref",
            [`TRQ-CURRENT-${randomUUID()}`, cargo, f.business],
          )
        ).rows[0];
        const stops = await db.adminPool.query(
          "insert into app.route_stops(trip_id,sequence,kind,address) values($1,0,'PICKUP',$2::jsonb),($1,1,'DROP',$3::jsonb) returning id,sequence",
          [f.trip, JSON.stringify(origin), JSON.stringify(destination)],
        );
        const leg = (
          await db.adminPool.query(
            "insert into app.route_legs(trip_id,sequence,from_stop_id,to_stop_id,distance_m,cost_minor,source) values($1,0,$2,$3,25000,12300,'CONTROLLED_TEST_FIXTURE') returning id",
            [
              f.trip,
              stops.rows.find((s) => s.sequence === 0)!.id,
              stops.rows.find((s) => s.sequence === 1)!.id,
            ],
          )
        ).rows[0].id;
        await db.adminPool.query(
          'insert into app.trip_leg_consignments(leg_id,consignment_id,allocated_minor) values($1,$2,12300)',
          [leg, cargo],
        );
        let arrivals = 0,
          release!: () => void;
        const both = new Promise<void>((resolve) => {
          release = resolve;
        });
        controls.trip = f.trip;
        controls.wait = async () => {
          arrivals++;
          if (arrivals === 2) release();
          let timer: ReturnType<typeof setTimeout> | undefined;
          try {
            await Promise.race([
              both,
              new Promise<never>((_, reject) => {
                timer = setTimeout(
                  () =>
                    reject(
                      Error(
                        'Both assignment transactions must reach the trip lock',
                      ),
                    ),
                  5000,
                );
              }),
            ]);
          } finally {
            clearTimeout(timer);
          }
        };
        const body = { driverId: f.driver, vehicleId: f.vehicle };
        const attempts = await Promise.all([
          f.request(
            `/api/v1/trips/${f.trip}/assign`,
            body,
            f.fleet,
            'POST',
            randomUUID(),
          ),
          f.request(
            `/api/v1/trips/${f.trip}/assign`,
            body,
            f.fleet,
            'POST',
            randomUUID(),
          ),
        ]);
        controls.trip = undefined;
        controls.wait = undefined;
        expect(arrivals).toBe(2);
        const winners = attempts.filter((r) => r.status === 201);
        expect(winners, JSON.stringify(attempts)).toHaveLength(1);
        const loser = attempts.find((r) => r.status !== 201)!;
        expect(loser.status, JSON.stringify(loser.body)).toBe(409);
        expect(loser.body.error.code).toBe('INVALID_TRIP_STATE');
        const assigned = winners[0]!.body.data;
        expect(previous).not.toContain(assigned.id);
        expect(assigned.driver_name).toBeTruthy();
        expect(assigned.vehicle_registration).toBeTruthy();
        expect(assigned).toMatchObject({
          trip_id: f.trip,
          driver_id: f.driver,
          vehicle_id: f.vehicle,
          transport_request_id: request.id,
          transport_request_ref: request.public_ref,
        });
        const list = await f.request(
          `/api/v1/assignments?businessId=${f.business}`,
          undefined,
          f.fleet,
          'GET',
        );
        expect(list.status).toBe(200);
        expect(
          list.body.data.find((row: { id: string }) => row.id === assigned.id),
        ).toMatchObject({
          transport_request_id: request.id,
          transport_request_ref: request.public_ref,
        });
        const detail = await f.request(
          `/api/v1/assignments/${assigned.id}?businessId=${f.business}`,
          undefined,
          f.fleet,
          'GET',
        );
        expect(detail.status).toBe(200);
        expect(detail.body.data).toMatchObject({
          id: assigned.id,
          trip_id: f.trip,
        });
        expect(
          (
            await c.api(
              'GET',
              `/assignments/${assigned.id}?businessId=${f.business}`,
              undefined,
              0,
            )
          ).status,
        ).toBe(403);
        expect(
          (
            await db.adminPool.query(
              "select count(*)::int n from app.driver_assignments where trip_id=$1 and status in ('PENDING_ACK','ACKNOWLEDGED')",
              [f.trip],
            )
          ).rows[0].n,
        ).toBe(1);
        expect(
          (
            await db.adminPool.query(
              'select status from app.trips where id=$1',
              [f.trip],
            )
          ).rows[0].status,
        ).toBe('AWAITING_ACK');
        const reservations = await db.adminPool.query(
          'select resource_kind,resource_id,active from app.resource_reservations where assignment_id=$1 order by resource_kind',
          [assigned.id],
        );
        expect(reservations.rows).toEqual([
          { resource_kind: 'DRIVER', resource_id: f.driver, active: true },
          { resource_kind: 'VEHICLE', resource_id: f.vehicle, active: true },
        ]);
        expect(
          (
            await db.adminPool.query(
              "select count(*)::int n from app.outbox_events where aggregate_id=$1 and kind='ASSIGNMENT_CREATED'",
              [assigned.id],
            )
          ).rows[0].n,
        ).toBe(1);
      } finally {
        controls.trip = undefined;
        controls.wait = undefined;
        await db.adminTransaction(async (q) => {
          const assignments = (
            await q.query(
              'select id from app.driver_assignments where trip_id=$1',
              [f.trip],
            )
          ).rows.map((r) => r.id);
          await q.query(
            'delete from app.outbox_events where aggregate_id=any($1::uuid[])',
            [assignments],
          );
          await q.query(
            'delete from app.resource_reservations where assignment_id=any($1::uuid[])',
            [assignments],
          );
          await q.query(
            'delete from app.trip_leg_consignments where leg_id in(select id from app.route_legs where trip_id=$1)',
            [f.trip],
          );
          await q.query('delete from app.route_legs where trip_id=$1', [
            f.trip,
          ]);
          await q.query('delete from app.route_stops where trip_id=$1', [
            f.trip,
          ]);
          await q.query(
            'delete from app.subscription_transactions where subscription_id in(select id from app.subscriptions where business_id=$1)',
            [f.business],
          );
          await q.query('delete from app.subscriptions where business_id=$1', [
            f.business,
          ]);
        });
      }
    },
  );
});
