import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { withCurrentCommerceFixture } from './testing/current-commerce-http-fixture.js';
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

it('preserves historical pickup readiness, order-wide freight and secret-code write guards with current sessions', async () => {
  await withCurrentAssignedTripFixture(
    {
      base,
      codeForEmail: (email) => codes.get(email),
      tripStatus: 'ACKNOWLEDGED',
    },
    async (f) => {
      await withCurrentCommerceFixture(
        { base, codeForEmail: (email) => codes.get(email) },
        async (c) => {
          const tripId = f.trip,
            runId = randomUUID();
          const duty = await f.request(
            '/api/v1/driver/duty-status',
            { dutyStatus: 'on_duty' },
            f.identity,
            'PUT',
          );
          expect(duty.status, JSON.stringify(duty.body)).toBe(200);
          const api = async (
            method: 'GET' | 'POST' | 'PATCH' | 'PUT',
            path: string,
            options: {
              actor: 'seller' | 'buyer' | 'fleet' | 'driver';
              body?: object;
            },
          ) => {
            const result =
              options.actor === 'seller' || options.actor === 'buyer'
                ? await c.api(
                    method,
                    path.slice('/api/v1'.length),
                    options.body,
                    options.actor === 'seller' ? 0 : 1,
                  )
                : await f.request(
                    path,
                    options.body,
                    options.actor === 'driver' ? f.identity : f.fleet,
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
            expect(response.status, `${label}: ${response.raw}`).toBeLessThan(
              300,
            );
            return response.body.data;
          };
          const errorOf = (response: { body: any }) =>
            response.body.error?.code;
          // Historical saved order/quote states isolate readiness compatibility.
          // This fixture does not create a carrier-quote flow for new orders.
          try {
            const order = await db.adminPool.query(
              `insert into app.orders (public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor)
     values ($1,$2,27000,27000,5400) returning id`,
              [`ORD-READINESS-${runId}`, c.businesses[1]],
            );
            const savedOrigin = {
              city: 'Mumbai',
              address: 'Controlled saved pickup gate',
              latitude: 19.075983,
              longitude: 72.877655,
            };
            const cargo = await db.adminPool.query(
              `insert into app.consignments (public_ref,order_id,seller_business_id,status,is_cargo_ready,origin)
     values ($1,$2,$3,'ASSIGNED',false,$4::jsonb) returning id`,
              [
                `CON-READINESS-${runId}`,
                order.rows[0].id,
                c.businesses[0],
                JSON.stringify(savedOrigin),
              ],
            );
            const consignmentId = cargo.rows[0].id as string;
            const invitationPath = `/api/v1/orders/${order.rows[0].id}/freight-quote-invitations`;
            expect(
              dataOf(
                await api('GET', invitationPath, { actor: 'buyer' }),
                'buyer quote invitations',
              ),
            ).toEqual([]);
            expect(
              (await api('GET', invitationPath, { actor: 'fleet' })).status,
            ).toBe(404);

            await db.adminPool.query(
              'insert into app.trip_consignments(trip_id,consignment_id) values($1,$2)',
              [tripId, consignmentId],
            );
            const path = `/api/v1/driver/trips/${tripId}/pickup-readiness`;
            const sellerPath = `/api/v1/consignments/${consignmentId}/pickup-code-readiness`;
            expect((await api('GET', path, { actor: 'seller' })).status).toBe(
              403,
            );
            expect(
              (await api('GET', sellerPath, { actor: 'fleet' })).status,
            ).toBe(403);
            const placed = dataOf(
              await api('GET', path, { actor: 'driver' }),
              'placed pickup readiness',
            );
            expect(
              (
                placed.consignments as Array<{
                  blockers: Array<{ code: string }>;
                }>
              )[0]!.blockers.map((b) => b.code),
            ).toContain('ORDER_NOT_CONFIRMED');
            expect(
              (
                placed.consignments as Array<{
                  blockers: Array<{ code: string }>;
                }>
              )[0]!.blockers.map((b) => b.code),
            ).not.toContain('FREIGHT_NOT_ACCEPTED');
            await db.adminPool.query(
              "update app.orders set status='CONFIRMED' where id=$1",
              [order.rows[0].id],
            );
            const readyPath = `/consignments/${consignmentId}/ready`;
            const readyBody = {
              origin: savedOrigin,
              weightKg: 1000,
              volumeM3: 5,
              packageEquivalent: 10,
              packageCount: 10,
            };
            const outsiderReady = await c.api('POST', readyPath, readyBody, 2);
            expect(outsiderReady.status).toBe(404);
            expect(errorOf(outsiderReady)).toBe('NOT_FOUND');
            const buyerReady = await c.api('POST', readyPath, readyBody, 1);
            expect([403, 404]).toContain(buyerReady.status);
            expect(
              (
                await db.adminPool.query(
                  'select is_cargo_ready from app.consignments where id=$1',
                  [consignmentId],
                )
              ).rows[0].is_cargo_ready,
            ).toBe(false);
            const ready = await c.api('POST', readyPath, readyBody, 0);
            expect(ready.status, JSON.stringify(ready.body)).toBe(200);
            expect(ready.body.data).toMatchObject({
              is_cargo_ready: true,
              cargo_measurement_source: 'SELLER_CONFIRMED',
              package_count: 10,
            });
            const loadPath = `/api/v1/driver/trips/${tripId}/load-events`;
            const loadBody = {
              consignmentId,
              kind: 'LOAD',
              actualWeightKg: 1000,
              actualPackageCount: 10,
              evidenceId: randomUUID(),
            };
            const awaitingFreight = dataOf(
              await api('GET', path, { actor: 'driver' }),
              'awaiting freight',
            );
            expect(
              (
                awaitingFreight.consignments as Array<{
                  blockers: Array<{ code: string }>;
                  canIssueCode: boolean;
                }>
              )[0]!.blockers.map((b) => b.code),
            ).toContain('FREIGHT_PRICE_REQUIRED');
            expect(
              (
                awaitingFreight.consignments as Array<{ canIssueCode: boolean }>
              )[0]!.canIssueCode,
            ).toBe(false);
            expect(
              dataOf(
                await api('GET', sellerPath, { actor: 'seller' }),
                'seller missing quote',
              ),
            ).toMatchObject({
              quoteState: 'AWAITING_FLEET',
              canIssueCode: false,
              blocker: {
                code: 'FREIGHT_PRICE_REQUIRED',
                responsibleRole: 'BUYER',
              },
            });
            expect(
              errorOf(
                await api(
                  'POST',
                  `/api/v1/consignments/${consignmentId}/pickup-code`,
                  {
                    actor: 'seller',
                  },
                ),
              ),
            ).toBe('FREIGHT_NOT_ACCEPTED');
            expect(
              errorOf(
                await api('POST', loadPath, {
                  actor: 'driver',
                  body: loadBody,
                }),
              ),
            ).toBe('FREIGHT_NOT_ACCEPTED');
            await db.adminPool.query(
              `insert into app.freight_estimates
       (consignment_id,amount_minor,source,carrier_business_id,quote_terms,expires_at,accepted_at)
     values ($1,50000,'CARRIER_QUOTE',$2,'Test carrier quote',now()+interval '1 day',now())`,
              [consignmentId, f.business],
            );
            const secondCargo = await db.adminPool.query(
              `insert into app.consignments (public_ref,order_id,seller_business_id,status,is_cargo_ready)
     values ($1,$2,$3,'ASSIGNED',true) returning id`,
              [
                `CON-READINESS-SECOND-${runId}`,
                order.rows[0].id,
                c.businesses[0],
              ],
            );
            const orderScope = dataOf(
              await api('GET', path, { actor: 'driver' }),
              'order-wide freight',
            );
            expect(
              (
                orderScope.consignments as Array<{ freightAccepted: boolean }>
              )[0]!.freightAccepted,
            ).toBe(false);
            expect(
              (orderScope.consignments as Array<{ quoteState: string }>)[0]!
                .quoteState,
            ).toBe('AWAITING_FLEET');
            const pendingQuote = await db.adminPool.query(
              `insert into app.freight_estimates
       (consignment_id,amount_minor,source,carrier_business_id,quote_terms,expires_at)
     values ($1,50000,'CARRIER_QUOTE',$2,'Second carrier quote',now()+interval '1 day') returning id`,
              [secondCargo.rows[0].id, f.business],
            );
            const awaitingBuyer = dataOf(
              await api('GET', path, { actor: 'driver' }),
              'buyer acceptance',
            );
            expect(
              (
                awaitingBuyer.consignments as Array<{
                  quoteState: string;
                  blockers: Array<{ code: string }>;
                }>
              )[0]!,
            ).toMatchObject({ quoteState: 'AWAITING_BUYER' });
            expect(
              (
                awaitingBuyer.consignments as Array<{
                  blockers: Array<{ code: string }>;
                }>
              )[0]!.blockers.map((b) => b.code),
            ).toContain('FREIGHT_NOT_ACCEPTED');
            expect(
              dataOf(
                await api('GET', sellerPath, { actor: 'seller' }),
                'seller awaiting buyer',
              ),
            ).toMatchObject({
              quoteState: 'AWAITING_BUYER',
              canIssueCode: false,
              blocker: {
                code: 'FREIGHT_NOT_ACCEPTED',
                responsibleRole: 'BUYER',
              },
            });
            await db.adminPool.query(
              'update app.freight_estimates set accepted_at=now() where id=$1',
              [pendingQuote.rows[0].id],
            );
            const accepted = dataOf(
              await api('GET', path, { actor: 'driver' }),
              'accepted freight',
            );
            expect(
              (accepted.consignments as Array<{ canIssueCode: boolean }>)[0]!
                .canIssueCode,
            ).toBe(true);
            expect(
              dataOf(
                await api('GET', sellerPath, { actor: 'seller' }),
                'seller accepted quote',
              ),
            ).toMatchObject({
              quoteState: 'ACCEPTED',
              assignmentReady: true,
              canIssueCode: true,
              blocker: null,
            });
            const codePath = `/consignments/${consignmentId}/pickup-code`;
            const outsiderCode = await c.api('POST', codePath, undefined, 2);
            expect(outsiderCode.status).toBe(404);
            expect(errorOf(outsiderCode)).toBe('NOT_FOUND');
            const buyerCode = await c.api('POST', codePath, undefined, 1);
            expect([403, 404]).toContain(buyerCode.status);
            expect(
              (
                await db.adminPool.query(
                  'select count(*)::int n from app.pickup_handoff_codes where consignment_id=$1',
                  [consignmentId],
                )
              ).rows[0].n,
            ).toBe(0);
            const issued = dataOf(
              await api(
                'POST',
                `/api/v1/consignments/${consignmentId}/pickup-code`,
                {
                  actor: 'seller',
                },
              ),
              'seller pickup code',
            );
            expect(String(issued.code)).toMatch(/^\d{6}$/);
            const savedCode = await db.adminPool.query(
              'select issued_by_auth_user_id,code_hash from app.pickup_handoff_codes where id=$1 and consignment_id=$2',
              [issued.challengeId, consignmentId],
            );
            expect(savedCode.rows).toHaveLength(1);
            expect(savedCode.rows[0].issued_by_auth_user_id).toBe(
              c.users[0]!.id,
            );
            expect(savedCode.rows[0].code_hash).not.toBe(String(issued.code));
            const estimates = await db.adminPool.query(
              'select id from app.freight_estimates where consignment_id in(select id from app.consignments where order_id=$1) and superseded_at is null',
              [order.rows[0].id],
            );
            const lateAcceptance = await c.api(
              'POST',
              `/orders/${order.rows[0].id}/accept-freight`,
              { estimateIds: estimates.rows.map((row) => row.id) },
              1,
            );
            expect(lateAcceptance.status).toBe(409);
            expect(errorOf(lateAcceptance)).toBe('PICKUP_STARTED');
            // New carrier bids were retired by ADR0017, including after handover.
            const retiredQuote = await f.request(
              `/api/v1/freight-quote-invitations/${randomUUID()}/quotes`,
              {
                amountMinor: '60000',
                terms: 'Controlled late revision',
                reason: 'After pickup code',
                expiresAt: new Date(Date.now() + 86400000).toISOString(),
              },
              f.fleet,
            );
            expect(retiredQuote.status).toBe(409);
            expect(errorOf(retiredQuote)).toBe('PLATFORM_PRICING_REQUIRED');
            const challenge = dataOf(
              await api('GET', path, { actor: 'driver' }),
              'active pickup challenge',
            );
            expect(
              (
                challenge.consignments as Array<{
                  challengeState: string;
                  canVerifyCode: boolean;
                }>
              )[0],
            ).toMatchObject({ challengeState: 'ACTIVE', canVerifyCode: true });
            expect(JSON.stringify(challenge)).not.toContain('code_hash');
            expect(JSON.stringify(challenge)).not.toContain('pickupHash');
            expect(JSON.stringify(challenge)).not.toContain(
              JSON.stringify(issued.code),
            );
            expect(
              errorOf(
                await api('POST', loadPath, {
                  actor: 'driver',
                  body: loadBody,
                }),
              ),
            ).toBe('PICKUP_CODE_REQUIRED');
            dataOf(
              await api(
                'POST',
                `/api/v1/driver/trips/${tripId}/consignments/${consignmentId}/verify-pickup-otp`,
                { actor: 'driver', body: { otp: issued.code } },
              ),
              'driver pickup verification',
            );
            const verified = dataOf(
              await api('GET', path, { actor: 'driver' }),
              'verified pickup',
            );
            expect(verified.canDepart).toBe(true);
            expect(
              (verified.consignments as Array<{ canLoad: boolean }>)[0]!
                .canLoad,
            ).toBe(true);
            expect(
              (verified.consignments as Array<{ challengeState: string }>)[0]!
                .challengeState,
            ).toBe('VERIFIED');
            await db.adminPool.query(
              "update app.freight_estimates set superseded_at=now() where consignment_id=$1 and source='CARRIER_QUOTE'",
              [consignmentId],
            );
            expect(
              errorOf(
                await api('POST', loadPath, {
                  actor: 'driver',
                  body: loadBody,
                }),
              ),
            ).toBe('FREIGHT_NOT_ACCEPTED');
            expect(
              errorOf(
                await api('POST', `/api/v1/driver/trips/${tripId}/start`, {
                  actor: 'driver',
                }),
              ),
            ).toBe('FREIGHT_NOT_ACCEPTED');
          } finally {
            await db.adminPool.query(
              'delete from app.pickup_handoff_codes where trip_id=$1',
              [tripId],
            );
            await db.adminPool.query(
              'delete from app.trip_consignments where trip_id=$1',
              [tripId],
            );
          }
        },
      );
    },
  );
});
