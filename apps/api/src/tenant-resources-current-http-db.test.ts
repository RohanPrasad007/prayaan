import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { withCurrentTripCargoFixture } from './testing/current-trip-cargo-http-fixture.js';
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

it('lets independent trip parties read and respond to an incident while outsiders cannot see or update it', async () => {
  await withCurrentTripCargoFixture(
    { base, codeForEmail: (email) => codes.get(email) },
    async ({ fleet: f, commerce: c }) => {
      const incident = (
        await db.adminPool.query(
          "insert into app.incidents(trip_id,reported_by,category,description) values($1,$2,'DELAY','Controlled saved delay report') returning id",
          [f.trip, f.identity.id],
        )
      ).rows[0].id as string;
      try {
        const views = await Promise.all([
          f.request(`/api/v1/incidents/${incident}`, undefined, f.fleet, 'GET'),
          c.api('GET', `/incidents/${incident}`, undefined, 0),
          c.api('GET', `/incidents/${incident}`, undefined, 1),
          f.request(
            `/api/v1/incidents/${incident}`,
            undefined,
            f.identity,
            'GET',
          ),
        ]);
        expect(views.map((r) => r.status)).toEqual([200, 200, 200, 200]);
        const outsiderFleet = await f.loginFleet();
        await f.createFleet(outsiderFleet);
        const denied = await Promise.all([
          c.api('GET', `/incidents/${incident}`, undefined, 2),
          c.api(
            'POST',
            `/incidents/${incident}/updates`,
            { message: 'Unrelated account must not write this' },
            2,
          ),
          f.request(
            `/api/v1/incidents/${incident}`,
            undefined,
            outsiderFleet,
            'GET',
          ),
        ]);
        expect(denied.map((r) => r.status)).toEqual([404, 404, 404]);
        const response = await c.api(
          'POST',
          `/incidents/${incident}/updates`,
          { message: 'Seller is reviewing this saved delay.' },
          0,
        );
        expect(response.status, JSON.stringify(response.body)).toBe(201);
        expect(response.body.data).toMatchObject({
          incident_id: incident,
          actor_user_id: c.users[0]!.id,
          message: 'Seller is reviewing this saved delay.',
        });
        expect(
          (
            await db.adminPool.query(
              'select status from app.incidents where id=$1',
              [incident],
            )
          ).rows[0].status,
        ).toBe('RESPONDED');
        expect(
          (
            await db.adminPool.query(
              'select count(*)::int n from app.incident_updates where incident_id=$1',
              [incident],
            )
          ).rows[0].n,
        ).toBe(1);
        const readback = await f.request(
          `/api/v1/incidents/${incident}`,
          undefined,
          f.fleet,
          'GET',
        );
        expect(readback.body.data.updates).toHaveLength(1);
        expect(readback.body.data.updates[0].id).toBe(response.body.data.id);
        const list = await c.api(
          'GET',
          `/trips/${f.trip}/incidents`,
          undefined,
          0,
        );
        expect(list.status).toBe(200);
        expect(list.body.data.map((r: { id: string }) => r.id)).toEqual([
          incident,
        ]);
      } finally {
        await db.adminPool.query(
          'delete from app.incident_updates where incident_id=$1',
          [incident],
        );
        await db.adminPool.query(
          'delete from app.incidents where id=$1 and trip_id=$2',
          [incident, f.trip],
        );
      }
    },
  );
});
afterAll(async () => {
  if (server)
    await new Promise<void>((resolve) => server.close(() => resolve()));
  await Promise.all([db.pool.end(), db.authPool.end(), db.adminPool.end()]);
});

it('denies every unrelated tenant HTTP/SQL resource read and write through current eligible app sessions', async () => {
  await withCurrentTripCargoFixture(
    { base, codeForEmail: (email) => codes.get(email) },
    async ({ fleet: f, commerce: c, order }) => {
      const outsiderFleet = await f.loginFleet();
      await f.createFleet(outsiderFleet);
      const pendingDriver = await f.createDriver();
      const issued = await f.request(
        `/api/v1/drivers/${pendingDriver}/activation-code`,
        {},
        f.fleet,
      );
      expect(issued.status).toBe(201);
      expect(
        (
          await db.adminPool.query(
            'select count(*)::int n from app.driver_activation_codes where driver_id=$1 and consumed_at is null and revoked_at is null',
            [pendingDriver],
          )
        ).rows[0].n,
      ).toBe(1);
      expect(
        (await c.api('GET', `/orders/${order}`, undefined, 1)).status,
      ).toBe(200);
      expect(
        (await f.request(`/api/v1/trips/${f.trip}`, undefined, f.fleet, 'GET'))
          .status,
      ).toBe(200);
      const checks = await Promise.all([
        c.api('GET', `/orders/${order}`, undefined, 2),
        f.request(`/api/v1/trips/${f.trip}`, undefined, outsiderFleet, 'GET'),
        c.api('GET', `/lots/${c.lot}/stock`, undefined, 2),
        c.api('GET', `/cart?businessId=${c.businesses[1]}`, undefined, 2),
        f.request(
          `/api/v1/vehicles?businessId=${f.business}`,
          undefined,
          outsiderFleet,
          'GET',
        ),
        c.api('POST', `/lots/${c.lot}/quantity`, { availableQty: 9999 }, 2),
      ]);
      expect(checks.map((r) => r.status)).toEqual([
        404, 404, 403, 403, 403, 403,
      ]);
      expect(
        Number(
          (
            await db.adminPool.query(
              'select available_qty from app.product_lots where id=$1',
              [c.lot],
            )
          ).rows[0].available_qty,
        ),
      ).toBe(10);
      const direct = await db.actorContext.run(c.users[2]!.id, () =>
        Promise.all([
          db.pool.query('select id from app.orders where id=$1', [order]),
          db.pool.query('select id from app.drivers where id=$1', [f.driver]),
          db.pool.query(
            'select id from app.driver_activation_codes where driver_id=$1',
            [pendingDriver],
          ),
          db.pool.query(
            'update app.product_lots set available_qty=9999 where id=$1 returning id',
            [c.lot],
          ),
        ]),
      );
      expect(direct.map((r) => r.rowCount)).toEqual([0, 0, 0, 0]);
      expect(
        Number(
          (
            await db.adminPool.query(
              'select available_qty from app.product_lots where id=$1',
              [c.lot],
            )
          ).rows[0].available_qty,
        ),
      ).toBe(10);
      const anonymous = await Promise.all([
        db.pool.query('select count(*)::int n from app.drivers'),
        db.pool.query(
          'select count(*)::int n from app.driver_activation_codes',
        ),
        db.pool.query('select count(*)::int n from app.onboarding_phones'),
      ]);
      expect(anonymous.map((r) => r.rows[0].n)).toEqual([0, 0, 0]);
    },
  );
});
