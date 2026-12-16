import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
import {
  withCurrentReviewedVehicleFixture,
  withCurrentVehicleApproval,
} from './testing/current-reviewed-vehicle-http-fixture.js';
import { withCurrentDriverApproval } from './testing/current-reviewed-driver-http-fixture.js';
import { withCurrentCommerceFixture } from './testing/current-commerce-http-fixture.js';
const codes = vi.hoisted(() => new Map<string, string>());
vi.mock('./email-otp-delivery.js', () => ({
  sendEmailOtp: vi.fn(async (email: string, code: string) => {
    codes.set(email, code);
  }),
}));
let server: Server, base: string;
const pg = db.adminPool,
  runId = randomUUID();
beforeAll(async () => {
  assertIsolatedAdminFixture();
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
});
afterAll(async () => {
  if (server)
    await new Promise<void>((resolve) => server.close(() => resolve()));
  await Promise.all([db.pool.end(), db.authPool.end(), db.adminPool.end()]);
});
function dataOf(r: { status: number; body: any; raw?: string }, label: string) {
  expect(
    r.status,
    label + ': ' + JSON.stringify(r.body),
  ).toBeGreaterThanOrEqual(200);
  expect(r.status, label + ': ' + JSON.stringify(r.body)).toBeLessThan(300);
  return r.body.data;
}
function errorOf(r: { body: any }) {
  return r.body.error?.code;
}
it('requires every affected business to reapprove the acknowledged replacement, preserves rejection/history/replay and blocks former Driver access', async () => {
  const options = { base, codeForEmail: (email: string) => codes.get(email) };
  await withCurrentReviewedVehicleFixture(options, async (primary) => {
    try {
      const sub = await primary.request(
        '/api/v1/subscriptions/demo',
        { businessId: primary.business, method: 'NEFT_SIMULATED' },
        primary.fleet,
        'POST',
        randomUUID(),
      );
      dataOf(sub, 'Fleet subscription');
      await withCurrentCommerceFixture(options, async (c) => {
        try {
          const email = 'replacement-' + randomUUID() + '@example.test',
            driver = await primary.createDriver(email);
          const code = dataOf(
            await primary.request(
              '/api/v1/drivers/' + driver + '/activation-code',
              {},
              primary.fleet,
            ),
            'replacement activation code',
          ).code as string;
          await withCurrentDriverApproval(
            {
              ...primary,
              driver,
              email,
              code,
              loginDriver: () => primary.loginDriver(email),
            },
            primary.reviewer,
            async (reviewedReplacement) => {
              await withCurrentVehicleApproval(
                reviewedReplacement,
                async (first) => {
                  await withCurrentVehicleApproval(
                    reviewedReplacement,
                    async (second) => {
                      const newDriver = { id: reviewedReplacement.driver },
                        replacementDriver = {
                          cookie: reviewedReplacement.identity.cookie,
                        },
                        vehicle = { id: first.vehicle },
                        nextVehicle = { id: second.vehicle };
                      dataOf(
                        await primary.request(
                          '/api/v1/driver/duty-status',
                          { dutyStatus: 'on_duty' },
                          reviewedReplacement.identity,
                          'PUT',
                        ),
                        'replacement Driver on duty',
                      );
                      const state = {
                        fleetBusinessId: primary.business,
                        vendorBusinessId: c.businesses[0]!,
                        buyerBusinessId: c.businesses[1]!,
                        driverId: primary.driver,
                        vehicleId: primary.vehicle,
                        fleetCookie: primary.fleet.cookie,
                        driverCookie: primary.identity.cookie,
                        vendorCookie: c.users[0]!.cookie,
                        buyerCookie: c.users[1]!.cookie,
                      };
                      const api = async (
                        method: 'GET' | 'POST' | 'PUT',
                        path: string,
                        opts: { cookie: string; body?: object; key?: string },
                      ) => {
                        const vendor = c.users.findIndex(
                          (u) => u.cookie === opts.cookie,
                        );
                        const r =
                          vendor >= 0
                            ? await c.api(
                                method,
                                path.slice('/api/v1'.length),
                                opts.body,
                                vendor,
                                opts.key,
                              )
                            : await primary.request(
                                path,
                                opts.body,
                                opts.cookie === primary.fleet.cookie
                                  ? primary.fleet
                                  : opts.cookie ===
                                      reviewedReplacement.identity.cookie
                                    ? reviewedReplacement.identity
                                    : primary.identity,
                                method,
                                opts.key,
                              );
                        return { ...r, raw: JSON.stringify(r.body) };
                      };
                      // Saved in-progress cargo/assignment isolates replacement execution;
                      // approvals, reassignments, ACKs and business decisions are actual APIs.
                      const fleetUser = await pg.query(
                        "select auth_user_id from app.business_memberships where business_id=$1 and role='OWNER' limit 1",
                        [state.fleetBusinessId],
                      );
                      const order = await pg.query(
                        `insert into app.orders (public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor,status)
     values ($1,$2,27000,27000,5400,'IN_TRANSIT') returning id`,
                        [`ORD-CHANGE-${runId}`, state.buyerBusinessId],
                      );
                      await pg.query(
                        "insert into app.order_items(order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor) values($1,$2,$3,'Saved replacement cargo','KG',1000,27,27000)",
                        [order.rows[0].id, state.vendorBusinessId, c.lot],
                      );
                      const consignment = await pg.query(
                        `insert into app.consignments (public_ref,order_id,seller_business_id,status,weight_kg,volume_m3,package_equivalent,package_count)
     values ($1,$2,$3,'IN_TRANSIT',1000,5,5,10) returning id`,
                        [
                          `CON-CHANGE-${runId}`,
                          order.rows[0].id,
                          state.vendorBusinessId,
                        ],
                      );
                      const trip = await pg.query(
                        `insert into app.trips (public_ref,owner_business_id,planned_start_at,planned_end_at,status)
     values ($1,$2,now()-interval '1 hour',now()+interval '1 hour','IN_PROGRESS') returning id`,
                        [`TRP-CHANGE-${runId}`, state.fleetBusinessId],
                      );
                      const tripId = trip.rows[0].id as string;
                      await pg.query(
                        'insert into app.trip_consignments (trip_id,consignment_id) values ($1,$2)',
                        [tripId, consignment.rows[0].id],
                      );
                      const current = await pg.query(
                        `insert into app.driver_assignments
       (trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,acknowledged_at,assigned_by)
     values ($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 hour',now()-interval '10 minutes',$4) returning id`,
                        [
                          tripId,
                          state.driverId,
                          state.vehicleId,
                          fleetUser.rows[0].auth_user_id,
                        ],
                      );
                      const changed = dataOf(
                        await api('POST', `/api/v1/trips/${tripId}/reassign`, {
                          cookie: state.fleetCookie,
                          key: `change-reassign-${runId}`,
                          body: {
                            currentAssignmentId: current.rows[0].id,
                            driverId: newDriver.id,
                            vehicleId: vehicle.id,
                            reason: 'Mid-trip truck breakdown replacement',
                          },
                        }),
                        'mid-trip replacement',
                      );
                      const replacement = changed.assignment as Record<
                        string,
                        unknown
                      >;
                      expect(
                        (
                          await api('GET', `/api/v1/trips/${tripId}`, {
                            cookie: state.driverCookie,
                          })
                        ).status,
                      ).toBe(404);
                      const approvals = dataOf(
                        await api(
                          'GET',
                          `/api/v1/trips/${tripId}/change-approvals`,
                          {
                            cookie: state.vendorCookie,
                          },
                        ),
                        'affected party approvals',
                      ) as unknown as Record<string, unknown>[];
                      expect(approvals).toHaveLength(2);
                      expect(
                        approvals.every((row) => row.status === 'PENDING'),
                      ).toBe(true);
                      expect(
                        new Set(approvals.map((row) => row.business_id)),
                      ).toEqual(
                        new Set([
                          state.vendorBusinessId,
                          state.buyerBusinessId,
                        ]),
                      );
                      const sellerApproval = approvals.find(
                        (row) => row.business_id === state.vendorBusinessId,
                      )!;
                      const path = `/api/v1/trips/${tripId}/change-approvals/${sellerApproval.id}/approve`;
                      const early = await api('POST', path, {
                        cookie: state.vendorCookie,
                      });
                      expect(errorOf(early)).toBe(
                        'ASSIGNMENT_NOT_ACKNOWLEDGED',
                      );
                      dataOf(
                        await api(
                          'POST',
                          `/api/v1/driver/assignments/${replacement.id}/acknowledge`,
                          {
                            cookie: replacementDriver.cookie,
                          },
                        ),
                        'replacement acknowledgement',
                      );
                      const blocked = await api(
                        'POST',
                        `/api/v1/driver/trips/${tripId}/deliver`,
                        {
                          cookie: replacementDriver.cookie,
                          body: { evidenceId: randomUUID() },
                        },
                      );
                      expect(errorOf(blocked)).toBe(
                        'TRIP_CHANGE_APPROVAL_REQUIRED',
                      );
                      const rejected = dataOf(
                        await api('POST', path.replace('/approve', '/reject'), {
                          cookie: state.vendorCookie,
                          key: `change-reject-${runId}`,
                          body: {
                            reason:
                              'Replacement truck is unsuitable for the agreed handover',
                          },
                        }),
                        'business rejection',
                      );
                      expect(rejected.status).toBe('REJECTED');
                      const stillBlocked = await api(
                        'POST',
                        `/api/v1/driver/trips/${tripId}/deliver`,
                        {
                          cookie: replacementDriver.cookie,
                          body: { evidenceId: randomUUID() },
                        },
                      );
                      expect(errorOf(stillBlocked)).toBe(
                        'TRIP_CHANGE_APPROVAL_REQUIRED',
                      );
                      const changedAgain = dataOf(
                        await api('POST', `/api/v1/trips/${tripId}/reassign`, {
                          cookie: state.fleetCookie,
                          key: `change-reassign-again-${runId}`,
                          body: {
                            currentAssignmentId: replacement.id,
                            driverId: newDriver.id,
                            vehicleId: nextVehicle.id,
                            reason: 'Alternative truck after buyer rejection',
                          },
                        }),
                        'second mid-trip replacement',
                      );
                      const nextAssignment = changedAgain.assignment as Record<
                        string,
                        unknown
                      >;
                      dataOf(
                        await api(
                          'POST',
                          `/api/v1/driver/assignments/${nextAssignment.id}/acknowledge`,
                          {
                            cookie: replacementDriver.cookie,
                          },
                        ),
                        'second replacement acknowledgement',
                      );
                      const history = dataOf(
                        await api(
                          'GET',
                          `/api/v1/trips/${tripId}/change-approvals`,
                          {
                            cookie: state.vendorCookie,
                          },
                        ),
                        'approval history',
                      ) as unknown as Record<string, unknown>[];
                      const currentApproval = history.find(
                        (item) =>
                          item.assignment_id === nextAssignment.id &&
                          item.business_id === state.vendorBusinessId,
                      );
                      expect(currentApproval?.status).toBe('PENDING');
                      const currentPath = `/api/v1/trips/${tripId}/change-approvals/${currentApproval?.id}/approve`;
                      const approved = dataOf(
                        await api('POST', currentPath, {
                          cookie: state.vendorCookie,
                          key: `change-approve-${runId}`,
                        }),
                        'business reapproval',
                      );
                      expect(approved.status).toBe('APPROVED');
                      const replay = dataOf(
                        await api('POST', currentPath, {
                          cookie: state.vendorCookie,
                          key: `change-approve-${runId}`,
                        }),
                        'replayed approval',
                      );
                      expect(replay.id).toBe(approved.id);
                      const buyerApproval = history.find(
                        (item) =>
                          item.assignment_id === nextAssignment.id &&
                          item.business_id === state.buyerBusinessId,
                      )!;
                      const buyerPath = `/api/v1/trips/${tripId}/change-approvals/${buyerApproval.id}/approve`;
                      const otherBusiness = await api('POST', buyerPath, {
                        cookie: state.vendorCookie,
                      });
                      expect([403, 404]).toContain(otherBusiness.status);
                      const waitingBuyer = await api(
                        'POST',
                        `/api/v1/driver/trips/${tripId}/deliver`,
                        {
                          cookie: replacementDriver.cookie,
                          body: { evidenceId: randomUUID() },
                        },
                      );
                      expect(errorOf(waitingBuyer)).toBe(
                        'TRIP_CHANGE_APPROVAL_REQUIRED',
                      );
                      const buyerApproved = dataOf(
                        await api('POST', buyerPath, {
                          cookie: state.buyerCookie,
                          key: `change-buyer-approve-${runId}`,
                        }),
                        'independent Buyer reapproval',
                      );
                      expect(buyerApproved.status).toBe('APPROVED');
                      expect(buyerApproved.approved_by_auth_user_id).toBe(
                        c.users[1]!.id,
                      );
                      const stale = await api('POST', path, {
                        cookie: state.vendorCookie,
                      });
                      expect(stale.status).toBe(409);
                      expect(errorOf(stale)).toBe('APPROVAL_NOT_PENDING');
                      const savedApprovals = await pg.query(
                        'select business_id,status from app.trip_change_approvals where assignment_id=$1',
                        [nextAssignment.id],
                      );
                      expect(savedApprovals.rows).toHaveLength(2);
                      expect(
                        savedApprovals.rows.every(
                          (row) => row.status === 'APPROVED',
                        ),
                      ).toBe(true);
                      const unblocked = await api(
                        'POST',
                        `/api/v1/driver/trips/${tripId}/deliver`,
                        {
                          cookie: replacementDriver.cookie,
                          body: { evidenceId: randomUUID() },
                        },
                      );
                      expect(errorOf(unblocked)).toBe('EVIDENCE_REQUIRED');
                    },
                  );
                },
              );
            },
          );
        } finally {
          await db.adminTransaction(async (q) => {
            const trips = (
              await q.query(
                'select id from app.trips where owner_business_id=$1',
                [primary.business],
              )
            ).rows.map((r) => r.id);
            const assignments = (
              await q.query(
                'select id from app.driver_assignments where trip_id=any($1::uuid[])',
                [trips],
              )
            ).rows.map((r) => r.id);
            await q.query(
              'delete from app.outbox_events where aggregate_id=any($1::uuid[])',
              [[...trips, ...assignments]],
            );
            await q.query(
              'delete from app.trip_change_approvals where trip_id=any($1::uuid[])',
              [trips],
            );
            await q.query(
              'delete from app.resource_reservations where assignment_id=any($1::uuid[])',
              [assignments],
            );
            await q.query(
              'delete from app.driver_assignments where trip_id=any($1::uuid[])',
              [trips],
            );
            await q.query(
              'delete from app.trip_events where trip_id=any($1::uuid[])',
              [trips],
            );
            await q.query(
              'delete from app.trip_consignments where trip_id=any($1::uuid[])',
              [trips],
            );
            await q.query('delete from app.trips where id=any($1::uuid[])', [
              trips,
            ]);
          });
        }
      });
    } finally {
      await pg.query(
        'delete from app.subscription_transactions where subscription_id in(select id from app.subscriptions where business_id=$1)',
        [primary.business],
      );
      await pg.query('delete from app.subscriptions where business_id=$1', [
        primary.business,
      ]);
    }
  });
}, 120000);
