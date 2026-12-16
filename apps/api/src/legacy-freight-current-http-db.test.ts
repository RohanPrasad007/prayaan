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
const codes = vi.hoisted(() => new Map<string, string>());
vi.mock('./email-otp-delivery.js', () => ({
  sendEmailOtp: vi.fn(async (email: string, code: string) => {
    codes.set(email, code);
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
function ok(r: { status: number; body: any }, status: number) {
  expect(r.status, JSON.stringify(r.body)).toBe(status);
  return r.body.data;
}
function error(r: { status: number; body: any }, code: string, status = 409) {
  expect(r.status, JSON.stringify(r.body)).toBe(status);
  expect(r.body.error.code).toBe(code);
}
async function fixture(run: (f: Fleet, c: Commerce) => Promise<void>) {
  const options = { base, codeForEmail: (email: string) => codes.get(email) };
  await withCurrentDriverFixture(options, async (f) => {
    try {
      ok(
        await f.request(
          '/api/v1/subscriptions/demo',
          { businessId: f.business, method: 'NEFT_SIMULATED' },
          f.fleet,
          'POST',
          randomUUID(),
        ),
        201,
      );
      await withCurrentCommerceFixture(options, async (c) => {
        try {
          await run(f, c);
        } finally {
          const trips = (
            await db.adminPool.query(
              'select id from app.trips where owner_business_id=$1',
              [f.business],
            )
          ).rows.map((r) => r.id);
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
      await db.adminPool.query(
        'delete from app.rate_cards where owner_business_id=$1',
        [f.business],
      );
      await db.adminPool.query(
        'delete from app.subscription_transactions where subscription_id in(select id from app.subscriptions where business_id=$1)',
        [f.business],
      );
      await db.adminPool.query(
        'delete from app.subscriptions where business_id=$1',
        [f.business],
      );
    }
  });
}
// Only saved historical orders use this schedule. This is not new checkout.
async function legacy(c: Commerce) {
  const order = (
    await db.adminPool.query(
      "insert into app.orders(public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor,advance_schedule) values($1,$2,20000,20000,4000,'LEGACY_GOODS_20_FREIGHT_FULL') returning *",
      [`ORD-LEGACY-${randomUUID()}`, c.businesses[1]],
    )
  ).rows[0];
  await db.adminPool.query(
    "insert into app.order_items(order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor) values($1,$2,$3,'Saved historical goods','KG',2,10000,20000)",
    [order.id, c.businesses[0], c.lot],
  );
  const cargo = (
    await db.adminPool.query(
      "insert into app.consignments(public_ref,order_id,seller_business_id,status,weight_kg,volume_m3,package_equivalent,package_count,origin,destination) values($1,$2,$3,'PENDING',1000,5,5,2,$4::jsonb,$5::jsonb) returning id",
      [
        `CON-LEGACY-${randomUUID()}`,
        order.id,
        c.businesses[0],
        JSON.stringify({ city: 'Mumbai' }),
        JSON.stringify({ city: 'Navi Mumbai' }),
      ],
    )
  ).rows[0].id as string;
  return { order, cargo };
}
async function quote(cargo: string, f: Fleet, amount: string) {
  return (
    await db.adminPool.query(
      "insert into app.freight_estimates(consignment_id,amount_minor,source,carrier_business_id,quote_terms,expires_at) values($1,$2,'CARRIER_QUOTE',$3,'Saved historical carrier terms',now()+interval '1 day') returning *",
      [cargo, amount, f.business],
    )
  ).rows[0];
}
async function accept(c: Commerce, order: string, id: string) {
  return ok(
    await c.api('POST', `/orders/${order}/accept-freight`, {
      estimateIds: [id],
    }),
    200,
  );
}
async function advance(c: Commerce, order: string) {
  const paid = ok(
    await c.api('POST', `/orders/${order}/payments/demo`, {
      purpose: 'ADVANCE',
      method: 'NEFT_SIMULATED',
    }),
    201,
  );
  expect(paid.amount_minor).toBe('4000');
  expect(paid.status).toBe('SUCCEEDED_DEMO');
  expect(paid.dispatchStatus).toBe('OPEN_POOL');
  return paid.transportRequests[0];
}
function planning(requestId: string, business: string) {
  return {
    requestId,
    fleetBusinessId: business,
    plannedStartAt: new Date(Date.now() + 60000).toISOString(),
    plannedEndAt: new Date(Date.now() + 3600000).toISOString(),
  };
}

it('preserves historical advance and balance while requiring accepted freight before trip planning or attachment', async () => {
  await fixture(async (f, c) => {
    const { order, cargo } = await legacy(c);
    const readiness = ok(
      await c.api('GET', `/orders/${order.id}/payment-readiness`),
      200,
    );
    expect(readiness).toMatchObject({
      canPayAdvance: true,
      advanceDueMinor: '4000',
      advanceSchedule: 'LEGACY_GOODS_20_FREIGHT_FULL',
      missingFreightConsignmentIds: [cargo],
      freightByConsignment: [
        {
          consignmentId: cargo,
          state: 'UNKNOWN',
          estimateId: null,
          amountMinor: null,
        },
      ],
    });
    const request = await advance(c, order.id);
    expect(request.owner_business_id).toBeNull();
    const plan = planning(request.id, f.business);
    // Unknown freight can no longer produce a claimed trip under current policy.
    error(
      await f.request('/api/v1/trips', plan, f.fleet, 'POST', randomUUID()),
      'FREIGHT_NOT_ACCEPTED',
    );
    expect(
      (
        await db.adminPool.query(
          'select count(*)::int n from app.trip_consignments where consignment_id=$1',
          [cargo],
        )
      ).rows[0].n,
    ).toBe(0);
    error(
      await c.api('POST', `/consignments/${cargo}/pickup-code`, undefined, 0),
      'FREIGHT_NOT_ACCEPTED',
    );
    const first = await quote(cargo, f, '50000');
    expect(
      ok(await c.api('GET', `/orders/${order.id}/payment-readiness`), 200)
        .freightByConsignment,
    ).toEqual([
      {
        consignmentId: cargo,
        state: 'ESTIMATED',
        estimateId: first.id,
        amountMinor: '50000',
      },
    ]);
    const accepted = await accept(c, order.id, first.id);
    expect(accepted).toMatchObject({
      freight_total_minor: '50000',
      total_minor: '70000',
      advance_due_minor: '4000',
    });
    const trip = ok(
      await f.request('/api/v1/trips', plan, f.fleet, 'POST', randomUUID()),
      201,
    );
    expect(trip.status).toBe('PLANNED');
    await db.adminPool.query(
      'update app.freight_estimates set superseded_at=now() where id=$1',
      [first.id],
    );
    const revised = await quote(cargo, f, '60000');
    error(
      await c.api('POST', `/consignments/${cargo}/pickup-code`, undefined, 0),
      'FREIGHT_NOT_ACCEPTED',
    );
    expect(await accept(c, order.id, revised.id)).toMatchObject({
      freight_total_minor: '60000',
      total_minor: '80000',
      advance_due_minor: '4000',
    });
    expect(
      (
        await db.adminPool.query(
          'select count(*)::int n from app.trip_consignments where trip_id=$1 and consignment_id=$2',
          [trip.id, cargo],
        )
      ).rows[0].n,
    ).toBe(1);
    const second = await legacy(c),
      secondRequest = await advance(c, second.order.id);
    const attachPath = `/api/v1/trips/${trip.id}/consignments`;
    error(
      await f.request(attachPath, { requestId: secondRequest.id }, f.fleet),
      'FREIGHT_NOT_ACCEPTED',
    );
    expect(
      (
        await db.adminPool.query(
          'select count(*)::int n from app.trip_consignments where consignment_id=$1',
          [second.cargo],
        )
      ).rows[0].n,
    ).toBe(0);
    const secondQuote = await quote(second.cargo, f, '50000');
    await accept(c, second.order.id, secondQuote.id);
    ok(
      await f.request(attachPath, { requestId: secondRequest.id }, f.fleet),
      201,
    );
    expect(
      (
        await db.adminPool.query(
          'select count(*)::int n from app.trip_consignments where trip_id=$1 and consignment_id=$2',
          [trip.id, second.cargo],
        )
      ).rows[0].n,
    ).toBe(1);
    error(
      await c.api('POST', `/orders/${order.id}/payments/demo`, {
        purpose: 'BALANCE',
        method: 'NEFT_SIMULATED',
      }),
      'DELIVERY_REQUIRED',
    );
    await db.adminPool.query(
      "update app.orders set status='DELIVERED' where id=$1",
      [order.id],
    );
    const balance = ok(
      await c.api('POST', `/orders/${order.id}/payments/demo`, {
        purpose: 'BALANCE',
        method: 'NEFT_SIMULATED',
      }),
      201,
    );
    expect(balance.amount_minor).toBe('76000');
    const ledger = await db.adminPool.query(
      'select purpose,amount_minor::text from app.order_payment_records where order_id=$1 order by purpose',
      [order.id],
    );
    expect(ledger.rows).toEqual([
      { purpose: 'ADVANCE', amount_minor: '4000' },
      { purpose: 'BALANCE', amount_minor: '76000' },
    ]);
  });
});

it('requires Buyer acceptance of saved legacy revisions without blocking its legacy goods advance or reviving new carrier bidding', async () => {
  await fixture(async (f, c) => {
    const { order, cargo } = await legacy(c);
    const card = ok(
      await f.request(
        '/api/v1/rate-cards/demo',
        {
          ownerBusinessId: f.business,
          rateMinorPerKm: 500,
          bodyMultiplierBp: 10000,
        },
        f.fleet,
      ),
      201,
    );
    const demo = ok(
      await c.api('POST', '/freight-estimates/demo', {
        consignmentId: cargo,
        rateCardId: card.id,
        distanceM: 100000,
        tollsMinor: 0,
      }),
      201,
    );
    error(
      await c.api('POST', `/orders/${order.id}/accept-freight`, {
        estimateIds: [demo.id],
      }),
      'CARRIER_QUOTE_REQUIRED',
    );
    const original = await quote(cargo, f, '50000');
    await accept(c, order.id, original.id);
    await db.adminPool.query(
      'update app.freight_estimates set superseded_at=now() where id=$1',
      [original.id],
    );
    const revised = await quote(cargo, f, '60000');
    expect(revised.accepted_at).toBeNull();
    const readiness = ok(
      await c.api('GET', `/orders/${order.id}/payment-readiness`),
      200,
    );
    expect(readiness.canPayAdvance).toBe(true);
    expect(readiness.freightByConsignment).toEqual([
      {
        consignmentId: cargo,
        state: 'ESTIMATED',
        estimateId: revised.id,
        amountMinor: '60000',
      },
    ]);
    await advance(c, order.id);
    const history = ok(
      await c.api('GET', `/orders/${order.id}/freight-estimates`),
      200,
    ) as any[];
    expect(history).toHaveLength(3);
    expect(
      history.find((q) => q.id === original.id).superseded_at,
    ).toBeTruthy();
    expect(history.find((q) => q.id === revised.id).accepted_at).toBeNull();
    expect(await accept(c, order.id, revised.id)).toMatchObject({
      freight_total_minor: '60000',
      total_minor: '80000',
      advance_due_minor: '4000',
    });
    error(
      await c.api('POST', '/freight-estimates/demo', {
        consignmentId: cargo,
        rateCardId: card.id,
        distanceM: 125000,
        tollsMinor: 0,
      }),
      'INVALID_ORDER_STATE',
    );
    error(
      await c.api('POST', '/freight-estimates/road-route', {
        consignmentId: cargo,
        rateCardId: card.id,
      }),
      'INVALID_ORDER_STATE',
    );
    error(
      await f.request(
        `/api/v1/freight-quote-invitations/${randomUUID()}/quotes`,
        { amountMinor: '60000', terms: 'Forbidden new carrier bid' },
        f.fleet,
      ),
      'PLATFORM_PRICING_REQUIRED',
    );
    error(
      await c.api('GET', `/orders/${order.id}/payment-readiness`, undefined, 2),
      'NOT_FOUND',
      404,
    );
  });
});

it('keeps new canonical checkout on explicit accepted fixed freight and twenty percent of the complete total', async () => {
  await fixture(async (_f, c) => {
    const order = ok(await c.submit(randomUUID()), 201);
    expect(order.advance_schedule).toBe('UPFRONT_20_TOTAL');
    error(
      await c.api('POST', `/orders/${order.id}/payments/demo`, {
        purpose: 'ADVANCE',
        method: 'NEFT_SIMULATED',
      }),
      'CHECKOUT_CONSENT_REQUIRED',
    );
    expect(
      (
        await db.adminPool.query(
          'select count(*)::int n from app.order_payment_records where order_id=$1',
          [order.id],
        )
      ).rows[0].n,
    ).toBe(0);
    const quotes = await db.adminPool.query(
      "select e.id from app.freight_estimates e join app.consignments c on c.id=e.consignment_id where c.order_id=$1 and e.source='PLATFORM_TARIFF' and e.superseded_at is null",
      [order.id],
    );
    const paid = ok(
      await c.api('POST', `/orders/${order.id}/payments/demo`, {
        purpose: 'ADVANCE',
        method: 'NEFT_SIMULATED',
        expectedOrderVersion: order.version,
        expectedTotalMinor: String(order.total_minor),
        freightEstimateIds: quotes.rows.map((q) => q.id),
      }),
      201,
    );
    expect(paid.amount_minor).toBe(
      ((BigInt(order.total_minor) + 4n) / 5n).toString(),
    );
    expect(paid.status).toBe('SUCCEEDED_DEMO');
  });
});
