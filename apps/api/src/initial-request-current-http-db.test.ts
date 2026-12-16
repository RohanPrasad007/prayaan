import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
import { withCurrentDriverFixture } from './testing/current-driver-http-fixture.js';
import { withCurrentCommerceFixture } from './testing/current-commerce-http-fixture.js';

const controls = vi.hoisted(() => ({
  codes: new Map<string, string>(),
  request: undefined as string | undefined,
  wait: undefined as undefined | (() => Promise<void>),
}));
vi.mock('./email-otp-delivery.js', () => ({
  sendEmailOtp: vi.fn(async (email: string, code: string) => {
    controls.codes.set(email, code);
  }),
}));
vi.mock('./road-routing.js', async (original) => ({
  ...(await original<typeof import('./road-routing.js')>()),
  roadRoute: vi.fn(async () => ({
    provider: 'OPENROUTESERVICE',
    profile: 'driving-car',
    distanceM: 25000,
    durationSeconds: 1800,
    observedAt: new Date().toISOString(),
    truckSafe: false,
  })),
}));
vi.mock('./db.js', async (original) => {
  const actual = await original<typeof import('./db.js')>();
  return {
    ...actual,
    transaction: async (run: Parameters<typeof actual.transaction>[0]) =>
      actual.transaction(async (client) => {
        const proxy = new Proxy(client, {
          get(target, key) {
            if (key === 'query')
              return async (sql: string, values?: unknown[]) => {
                if (
                  typeof sql === 'string' &&
                  sql.replace(/\s+/g, ' ').trim() ===
                    'select * from app.transport_requests where id=$1 for update' &&
                  values?.[0] === controls.request
                )
                  await controls.wait?.();
                return target.query(sql, values);
              };
            const value = Reflect.get(target, key);
            return typeof value === 'function' ? value.bind(target) : value;
          },
        });
        return run(proxy);
      }),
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

type Fleet = Parameters<Parameters<typeof withCurrentDriverFixture>[1]>[0];
type Commerce = Parameters<Parameters<typeof withCurrentCommerceFixture>[1]>[0];
async function fixture(
  run: (
    f: Fleet,
    c: Commerce,
    fleets: { identity: Fleet['fleet']; business: string }[],
  ) => Promise<void>,
) {
  const options = {
    base,
    codeForEmail: (email: string) => controls.codes.get(email),
  };
  await withCurrentDriverFixture(options, async (f) => {
    const other = await f.loginFleet();
    const fleets = [
      { identity: f.fleet, business: f.business },
      { identity: other, business: await f.createFleet(other) },
    ];
    try {
      for (const fleet of fleets) {
        const subscription = await f.request(
          '/api/v1/subscriptions/demo',
          { businessId: fleet.business, method: 'NEFT_SIMULATED' },
          fleet.identity,
          'POST',
          randomUUID(),
        );
        expect(subscription.status, JSON.stringify(subscription.body)).toBe(
          201,
        );
      }
      await withCurrentCommerceFixture(options, async (c) => {
        try {
          await run(f, c, fleets);
        } finally {
          const trips = (
            await db.adminPool.query(
              'select id from app.trips where owner_business_id=any($1::uuid[])',
              [fleets.map((x) => x.business)],
            )
          ).rows.map((x) => x.id);
          await db.adminPool.query(
            'delete from app.trip_consignments where trip_id=any($1::uuid[])',
            [trips],
          );
          await db.adminPool.query(
            'delete from app.trip_events where trip_id=any($1::uuid[])',
            [trips],
          );
          await db.adminPool.query(
            'delete from app.outbox_events where aggregate_id=any($1::uuid[])',
            [trips],
          );
          await db.adminPool.query(
            'delete from app.trips where id=any($1::uuid[])',
            [trips],
          );
        }
      });
    } finally {
      controls.request = undefined;
      controls.wait = undefined;
      const businesses = fleets.map((x) => x.business);
      await db.adminPool.query(
        'delete from app.fleet_service_corridors where fleet_business_id=any($1::uuid[])',
        [businesses],
      );
      await db.adminPool.query(
        'delete from app.subscription_transactions where subscription_id in(select id from app.subscriptions where business_id=any($1::uuid[]))',
        [businesses],
      );
      await db.adminPool.query(
        'delete from app.subscriptions where business_id=any($1::uuid[])',
        [businesses],
      );
    }
  });
}
async function book(c: Commerce, fleetBusinessId?: string) {
  const response = await c.submit(randomUUID());
  expect(response.status, JSON.stringify(response.body)).toBe(201);
  const order = response.body.data;
  const quotes = await db.adminPool.query(
    "select e.id from app.freight_estimates e join app.consignments c on c.id=e.consignment_id where c.order_id=$1 and e.source='PLATFORM_TARIFF' and e.superseded_at is null",
    [order.id],
  );
  const advance = await c.api('POST', `/orders/${order.id}/payments/demo`, {
    purpose: 'ADVANCE',
    method: 'NEFT_SIMULATED',
    expectedOrderVersion: Number(order.version),
    expectedTotalMinor: String(order.total_minor),
    freightEstimateIds: quotes.rows.map((r) => r.id),
    ...(fleetBusinessId ? { fleetBusinessId } : {}),
  });
  expect(advance.status, JSON.stringify(advance.body)).toBe(201);
  expect(advance.body.data.status).toBe('SUCCEEDED_DEMO');
  expect(advance.body.data.dispatchStatus).toBe(
    fleetBusinessId ? 'READY' : 'OPEN_POOL',
  );
  expect(advance.body.data.transportRequests).toHaveLength(1);
  return { order, request: advance.body.data.transportRequests[0] };
}
function plan(requestId: string, fleetBusinessId: string) {
  return {
    requestId,
    fleetBusinessId,
    plannedStartAt: new Date(Date.now() + 60000).toISOString(),
    plannedEndAt: new Date(Date.now() + 3600000).toISOString(),
  };
}
async function ready(c: Commerce, cargo: string) {
  const row = (
    await db.adminPool.query(
      'select version,packing_version,required_body_type,requires_refrigeration,is_hazmat from app.consignments where id=$1',
      [cargo],
    )
  ).rows[0];
  const r = await c.api(
    'POST',
    `/consignments/${cargo}/ready`,
    {
      mode: 'PROFILE',
      expectedConsignmentVersion: row.version,
      expectedPackingVersion: row.packing_version,
      sellerConfirmed: true,
      requiredBodyType: row.required_body_type,
      requiresRefrigeration: row.requires_refrigeration,
      isHazmat: row.is_hazmat,
    },
    0,
  );
  return r;
}
async function race(requestId: string, tasks: (() => Promise<any>)[]) {
  let arrivals = 0,
    release!: () => void;
  const arrived = new Promise<void>((resolve) => {
    release = resolve;
  });
  controls.request = requestId;
  controls.wait = async () => {
    arrivals++;
    if (arrivals === 2) release();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        arrived,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () =>
              reject(
                Error(
                  'Both independent request transactions must reach the claim barrier',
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
  try {
    const results = await Promise.all(tasks.map((task) => task()));
    expect(arrivals).toBe(2);
    expect(
      results.filter((r) => r.status === 201),
      JSON.stringify(results),
    ).toHaveLength(1);
    expect(
      results.filter((r) => [404, 409].includes(r.status)),
      JSON.stringify(results),
    ).toHaveLength(1);
    return results;
  } finally {
    controls.request = undefined;
    controls.wait = undefined;
  }
}

it('lets corridor-free subscribed Fleets discover unready cargo and only one transaction plan its trip', async () => {
  await fixture(async (f, c, fleets) => {
    const { order, request } = await book(c);
    for (const fleet of fleets) {
      const corridors = await f.request(
        `/api/v1/fleet/corridors?businessId=${fleet.business}`,
        undefined,
        fleet.identity,
        'GET',
      );
      expect(corridors.status).toBe(200);
      expect(corridors.body.data).toEqual([]);
      const list = await f.request(
        `/api/v1/transport-requests?businessId=${fleet.business}`,
        undefined,
        fleet.identity,
        'GET',
      );
      expect(list.status, JSON.stringify(list.body)).toBe(200);
      expect(
        list.body.data.some((r: { id: string }) => r.id === request.id),
      ).toBe(true);
      const detail = await f.request(
        `/api/v1/transport-requests/${request.id}`,
        undefined,
        fleet.identity,
        'GET',
      );
      expect(detail.status).toBe(200);
      expect(detail.body.data).toMatchObject({
        order_ref: order.public_ref,
        buyer_business_id: c.businesses[1],
      });
    }
    const attempts = await race(
      request.id,
      fleets.map(
        (fleet) => () =>
          f.request(
            '/api/v1/trips',
            plan(request.id, fleet.business),
            fleet.identity,
            'POST',
            randomUUID(),
          ),
      ),
    );
    const winner = fleets[attempts[0].status === 201 ? 0 : 1]!;
    const saved = await db.adminPool.query(
      'select owner_business_id,status from app.transport_requests where id=$1',
      [request.id],
    );
    expect(saved.rows[0]).toMatchObject({
      owner_business_id: winner.business,
      status: 'ASSIGNED',
    });
    expect(
      (
        await db.adminPool.query(
          'select count(*)::int n from app.trip_consignments where consignment_id=$1',
          [request.consignment_id],
        )
      ).rows[0].n,
    ).toBe(1);
    const blockedReady = await ready(c, request.consignment_id);
    expect(blockedReady.status, JSON.stringify(blockedReady.body)).toBe(409);
    expect(blockedReady.body.error.code).toBe('CARGO_FIT_REVIEW_REQUIRED');
    expect(
      (
        await db.adminPool.query(
          'select is_cargo_ready from app.consignments where id=$1',
          [request.consignment_id],
        )
      ).rows[0].is_cargo_ready,
    ).toBe(false);
    expect(
      (
        await f.request(
          `/api/v1/transport-requests/${request.id}`,
          undefined,
          winner.identity,
          'GET',
        )
      ).status,
    ).toBe(200);
  });
});
it('accepts and plans a targeted request before Seller readiness, preserves replay and records the accepting actor', async () => {
  await fixture(async (f, c, fleets) => {
    const fleet = fleets[0]!,
      { request } = await book(c, fleet.business);
    const path = `/api/v1/transport-requests/${request.id}/accept`;
    const accepted = await f.request(path, {}, fleet.identity);
    expect(accepted.status, JSON.stringify(accepted.body)).toBe(201);
    expect(accepted.body.data).toMatchObject({
      status: 'ACCEPTED',
      consignmentStatus: 'PENDING',
      planningState: 'READY_TO_PLAN',
      cargoReady: false,
      owner_business_id: fleet.business,
    });
    expect((await f.request(path, {}, fleet.identity)).status).toBe(200);
    const trip = await f.request(
      '/api/v1/trips',
      plan(request.id, fleet.business),
      fleet.identity,
      'POST',
      randomUUID(),
    );
    expect(trip.status, JSON.stringify(trip.body)).toBe(201);
    expect(trip.body.data.status).toBe('PLANNED');
    const code = await c.api(
      'POST',
      `/consignments/${request.consignment_id}/pickup-code`,
      undefined,
      0,
    );
    expect(code.status).toBe(409);
    expect(code.body.error.code).toBe('CARGO_NOT_READY');
    const blockedReady = await ready(c, request.consignment_id);
    expect(blockedReady.status, JSON.stringify(blockedReady.body)).toBe(409);
    expect(blockedReady.body.error.code).toBe('CARGO_FIT_REVIEW_REQUIRED');
    expect(
      (
        await db.adminPool.query(
          'select is_cargo_ready from app.consignments where id=$1',
          [request.consignment_id],
        )
      ).rows[0].is_cargo_ready,
    ).toBe(false);
    const saved = await db.adminPool.query(
      'select status,owner_business_id,accepted_at,accepted_by_auth_user_id from app.transport_requests where id=$1',
      [request.id],
    );
    expect(saved.rows[0]).toMatchObject({
      status: 'ASSIGNED',
      owner_business_id: fleet.business,
      accepted_by_auth_user_id: fleet.identity.id,
    });
    expect(saved.rows[0].accepted_at).not.toBeNull();
  });
});
it('lets only one matching Fleet accept a ready pooled request before it creates the single planned trip', async () => {
  await fixture(async (f, c, fleets) => {
    for (const fleet of fleets) {
      const corridor = await f.request(
        '/api/v1/fleet/corridors',
        {
          fleetBusinessId: fleet.business,
          originCity: 'Mumbai',
          destinationCity: 'Navi Mumbai',
        },
        fleet.identity,
      );
      expect(corridor.status, JSON.stringify(corridor.body)).toBe(201);
    }
    const { request } = await book(c);
    const confirmed = await ready(c, request.consignment_id);
    expect(confirmed.status, JSON.stringify(confirmed.body)).toBe(200);
    expect(confirmed.body.data.is_cargo_ready).toBe(true);
    const attempts = await race(
      request.id,
      fleets.map(
        (fleet) => () =>
          f.request(
            `/api/v1/transport-requests/${request.id}/accept`,
            { fleetBusinessId: fleet.business },
            fleet.identity,
          ),
      ),
    );
    const winner = fleets[attempts[0].status === 201 ? 0 : 1]!;
    const saved = await db.adminPool.query(
      'select status,owner_business_id,accepted_at,accepted_by_auth_user_id from app.transport_requests where id=$1',
      [request.id],
    );
    expect(saved.rows[0]).toMatchObject({
      status: 'ACCEPTED',
      owner_business_id: winner.business,
      accepted_by_auth_user_id: winner.identity.id,
    });
    expect(saved.rows[0].accepted_at).not.toBeNull();
    expect(
      (
        await db.adminPool.query(
          'select count(*)::int n from app.trip_consignments where consignment_id=$1',
          [request.consignment_id],
        )
      ).rows[0].n,
    ).toBe(0);
    const trip = await f.request(
      '/api/v1/trips',
      plan(request.id, winner.business),
      winner.identity,
      'POST',
      randomUUID(),
    );
    expect(trip.status, JSON.stringify(trip.body)).toBe(201);
    expect(trip.body.data.status).toBe('PLANNED');
    expect(
      (
        await db.adminPool.query(
          'select count(*)::int n from app.trip_consignments where consignment_id=$1',
          [request.consignment_id],
        )
      ).rows[0].n,
    ).toBe(1);
  });
});
