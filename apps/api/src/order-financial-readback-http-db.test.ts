import { randomUUID } from 'node:crypto';
import { createPackingFixture } from './testing/commerce-fixture.js';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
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
const fixture = (run: Parameters<typeof withCurrentCommerceFixture>[1]) =>
  withCurrentCommerceFixture(
    { base, codeForEmail: (email) => codes.get(email) },
    run,
  );

type Fixture = Parameters<Parameters<typeof withCurrentCommerceFixture>[1]>[0];
/** Exercise the existing explicit simulation contract in this isolated fixture.
 * No bank transfer, external provider or real settlement is claimed. */
async function simulatedAdvance(f: Fixture, order: Record<string, any>) {
  const quotes = await db.adminPool.query(
    "select e.id from app.freight_estimates e join app.consignments c on c.id=e.consignment_id where c.order_id=$1 and e.source='PLATFORM_TARIFF' and e.superseded_at is null order by e.id",
    [order.id],
  );
  const response = await f.api('POST', `/orders/${order.id}/payments/demo`, {
    purpose: 'ADVANCE',
    method: 'NEFT_SIMULATED',
    expectedOrderVersion: Number(order.version),
    expectedTotalMinor: String(order.total_minor),
    freightEstimateIds: quotes.rows.map((r) => r.id),
  });
  expect(response.status, JSON.stringify(response.body)).toBe(201);
  expect(response.body.data).toMatchObject({
    status: 'SUCCEEDED_DEMO',
    method: 'NEFT_SIMULATED',
    dispatchStatus: 'OPEN_POOL',
  });
  expect(response.body.data.amount_minor).toBe(
    ((BigInt(order.total_minor) + 4n) / 5n).toString(),
  );
  return response.body.data;
}

it('lets a separate Buyer reorder and read by reference while Seller views withhold whole-order payment history', async () => {
  await fixture(async (f) => {
    await db.adminPool.query(
      'update app.product_lots set available_qty=100 where id=$1',
      [f.lot],
    );
    const booked = await f.api('POST', '/orders', f.body());
    expect(booked.status, JSON.stringify(booked.body)).toBe(201);
    const order = booked.body.data;
    expect(order.goods_subtotal_minor).toBe('20000');
    const input = { buyerBusinessId: f.businesses[1] };
    expect(
      (await f.api('POST', `/cart/reorder/${order.id}`, input)).status,
    ).toBe(200);
    const cart = await f.api('GET', `/cart?businessId=${f.businesses[1]}`);
    expect(
      cart.body.data.items.map((r: { lot_id: string }) => r.lot_id),
    ).toEqual([f.lot]);
    expect(
      (await f.api('POST', `/cart/reorder/${order.id}`, input, 0)).status,
    ).toBe(403);
    const byRef = await f.api('GET', `/orders/${order.public_ref}`);
    expect(byRef.status).toBe(200);
    expect(byRef.body.data.id).toBe(order.id);
    const listing = await f.api(
      'GET',
      `/orders?buyerBusinessId=${f.businesses[1]}`,
    );
    expect(listing.status).toBe(200);
    expect(
      listing.body.data.buyerOrders.some(
        (r: { id: string }) => r.id === order.id,
      ),
    ).toBe(true);
    expect(
      (
        await f.api(
          'GET',
          `/orders?buyerBusinessId=${f.businesses[1]}`,
          undefined,
          0,
        )
      ).status,
    ).toBe(403);
    const payment = await simulatedAdvance(f, order);
    const buyer = await f.api('GET', `/orders/${order.id}`);
    expect(buyer.status).toBe(200);
    expect(
      buyer.body.data.paymentRecords.map((r: { id: string }) => r.id),
    ).toEqual([payment.id]);
    const seller = await f.api('GET', `/orders/${order.id}`, undefined, 0);
    expect(seller.status).toBe(200);
    expect(seller.body.data).toMatchObject({
      goods_subtotal_minor: '20000',
      advance_due_minor: null,
      financialScope: 'SELLER_GOODS',
      paymentSummary: null,
      advancePaymentRecord: null,
      balancePaymentRecord: null,
      paymentRecords: [],
    });
    expect(seller.body.data.items[0].unit_price_minor).toBe('10000');
    expect(seller.body.data.consignments[0]).toMatchObject({
      goods_subtotal_minor: '20000',
    });
    expect(seller.body.data.consignments[0].items).toHaveLength(1);
    const sellerRef = await f.api(
      'GET',
      `/orders/${order.public_ref}`,
      undefined,
      0,
    );
    expect(sellerRef.status).toBe(200);
    expect(sellerRef.body.data.id).toBe(order.id);
    const saved = await db.adminPool.query(
      'select available_qty::text from app.product_lots where id=$1',
      [f.lot],
    );
    expect(saved.rows[0].available_qty).toBe('98.0000');
  });
});

it('cancels a paid controlled mixed-Seller order atomically with one restock per Seller and explicit simulated refund history', async () => {
  await fixture(async (f) => {
    const second = randomUUID();
    await db.adminTransaction(async (q) => {
      await q.query(
        "insert into app.business_capabilities(business_id,capability) values($1,'SELLER')",
        [f.businesses[2]],
      );
      await q.query(
        "update app.business_locations set kind='PICKUP_GATE' where id=$1",
        [f.locations[2]],
      );
      await q.query(
        'update app.product_lots set available_qty=100 where id=$1',
        [f.lot],
      );
      await q.query(
        `insert into app.product_lots(id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
        values($1,$2,$3,'Second cancel lot','KG',12000,100,1,'PUBLISHED',$4)`,
        [
          second,
          `LOT-${second}`,
          f.businesses[2],
          JSON.stringify({
            city: 'Navi Mumbai',
            address: 'Controlled warehouse gate',
            pincode: '400703',
            latitude: 19.033,
            longitude: 73.029,
            sourceLocationId: f.locations[2],
            sourceLocationVersion: 1,
          }),
        ],
      );
      await createPackingFixture(
        q,
        f.businesses[2]!,
        f.users[2]!.id,
        'KG',
        second,
      );
    });
    const booked = await f.api('POST', '/orders', {
      ...f.body(),
      items: [
        { lotId: f.lot, quantity: 10 },
        { lotId: second, quantity: 10 },
      ],
    });
    expect(booked.status, JSON.stringify(booked.body)).toBe(201);
    const order = booked.body.data;
    await simulatedAdvance(f, order);
    const accepted = await db.adminPool.query(
      `select count(*)::int as count from app.freight_estimates e join app.consignments c on c.id=e.consignment_id where c.order_id=$1 and e.source='PLATFORM_TARIFF' and e.accepted_at is not null`,
      [order.id],
    );
    expect(accepted.rows[0].count).toBe(2);
    const cancelled = await f.api('POST', `/orders/${order.id}/cancel`, {
      reason: 'Controlled Buyer cancellation',
    });
    expect(cancelled.status, JSON.stringify(cancelled.body)).toBe(200);
    expect(cancelled.body.data.cancelledConsignmentIds).toHaveLength(2);
    expect(cancelled.body.data.order).toMatchObject({
      status: 'CANCELLED',
      advance_due_minor: '0',
    });
    const stocks = await db.adminPool.query(
      'select id,available_qty::text from app.product_lots where id=any($1::uuid[])',
      [[f.lot, second]],
    );
    expect(new Map(stocks.rows.map((r) => [r.id, r.available_qty]))).toEqual(
      new Map([
        [f.lot, '100.0000'],
        [second, '100.0000'],
      ]),
    );
    const effects = await db.adminPool.query(
      `select (select count(*)::int from app.stock_ledger where order_id=$1 and event_kind='CONSIGNMENT_CANCELLED') as restocks,(select count(*)::int from app.order_payment_adjustments where order_id=$1 and adjustment_type='SIMULATED_REFUND') as refunds,(select count(*)::int from app.consignments where order_id=$1 and status='CANCELLED') as cancelled`,
      [order.id],
    );
    expect(effects.rows[0].restocks).toBe(2);
    expect(effects.rows[0].cancelled).toBe(2);
    expect(effects.rows[0].refunds).toBeGreaterThan(0);
  });
});

it('keeps draft offers private, pins exact accepted terms and projects controlled payment history without a second conversion', async () => {
  await fixture(async (f) => {
    await db.adminPool.query(
      "update app.businesses set name=case when id=$1 then 'Current Offer Seller' else 'Current Offer Buyer' end where id=any($2::uuid[])",
      [f.businesses[0], f.businesses.slice(0, 2)],
    );
    await db.adminPool.query(
      "update app.product_lots set title='Offer lot',units_per_pack=25,available_qty=100 where id=$1",
      [f.lot],
    );
    const created = await f.api(
      'POST',
      '/offers',
      {
        lotId: f.lot,
        buyerBusinessId: f.businesses[1],
        validUntil: new Date(Date.now() + 86400000).toISOString(),
        items: [{ lotId: f.lot, quantity: 2, unitPriceMinor: 9000 }],
      },
      0,
    );
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const id = created.body.data.id as string,
      path = `/offers/${id}`;
    expect((await f.api('GET', path)).status).toBe(404);
    expect((await f.api('GET', `${path}/messages`)).status).toBe(404);
    expect((await f.api('POST', `${path}/publish`, {}, 0)).status).toBe(200);
    const inbox = await f.api(
      'GET',
      `/offers/open?businessId=${f.businesses[1]}`,
    );
    expect(inbox.status).toBe(200);
    expect(inbox.body.data.map((r: { id: string }) => r.id)).toContain(id);
    expect((await f.api('GET', path, undefined, 2)).status).toBe(404);
    const counter = await f.api('POST', `${path}/respond`, {
      responseType: 'COUNTEROFFER',
      items: [{ lotId: f.lot, quantity: 2, unitPriceMinor: 8500 }],
      expectedVersion: 1,
    });
    expect(counter.status).toBe(200);
    expect(counter.body.data).toMatchObject({
      status: 'COUNTERED',
      version: 2,
    });
    const accepted = await f.api(
      'POST',
      `${path}/respond`,
      { responseType: 'ACCEPT', expectedVersion: 2 },
      0,
    );
    expect(accepted.status).toBe(200);
    expect(accepted.body.data.status).toBe('ACCEPTED');
    expect(accepted.body.data.accepted_version_id).toBeTruthy();
    const detail = await f.api('GET', path);
    expect(detail.status).toBe(200);
    expect(detail.body.data).toMatchObject({
      buyer_business_name: 'Current Offer Buyer',
      seller_business_name: 'Current Offer Seller',
      lot_title: 'Offer lot',
      unit_code: 'KG',
      paymentStatus: 'NO_ORDER',
    });
    expect(detail.body.data.versions).toHaveLength(2);
    expect(detail.body.data.items[0]).toMatchObject({
      lot_title: 'Offer lot',
      unit_code: 'KG',
      quantity: '2.0000',
      unit_price_minor: '8500',
      line_total_minor: '17000',
    });
    await expect(
      db.actorContext.run(f.users[1]!.id, () =>
        db.pool.query('update app.offers set total_minor=1 where id=$1', [id]),
      ),
    ).rejects.toMatchObject({ code: '23514' });
    const payload = {
      destination: f.body().destination,
      deliveryContact: {
        contactName: 'Offer Receiver',
        contactPhone: '+919876543217',
      },
    };
    const converted = await f.api('POST', `${path}/convert-to-order`, payload);
    expect(converted.status, JSON.stringify(converted.body)).toBe(201);
    const order = converted.body.data;
    expect(order.goods_subtotal_minor).toBe('17000');
    expect(order.total_minor).toBe('32000');
    const cargo = await db.adminPool.query(
      'select origin,destination from app.consignments where order_id=$1',
      [order.id],
    );
    expect(cargo.rows[0].origin.contactSource).toBe('MISSING');
    expect(cargo.rows[0].destination).toMatchObject({
      contactName: 'Offer Receiver',
      contactPhone: '+919876543217',
      contactSource: 'BOOKING_OVERRIDE',
    });
    const line = await db.adminPool.query(
      'select units_per_pack_snapshot from app.order_items where order_id=$1',
      [order.id],
    );
    expect(line.rows).toEqual([{ units_per_pack_snapshot: '25.0000' }]);
    expect(
      await f.api('POST', `/cart/reorder/${order.id}`, {
        buyerBusinessId: f.businesses[1],
      }),
    ).toMatchObject({
      status: 409,
      body: { error: { code: 'REORDER_CHANGED' } },
    });
    expect(
      (await f.api('GET', `/cart?businessId=${f.businesses[1]}`)).body.data
        .items,
    ).toEqual([]);
    const link = await db.adminPool.query(
      'select offer_id,offer_version_id from app.orders where id=$1',
      [order.id],
    );
    expect(link.rows[0]).toEqual({
      offer_id: id,
      offer_version_id: accepted.body.data.accepted_version_id,
    });
    const sellers = await f.api('GET', '/orders', undefined, 0);
    expect(sellers.status).toBe(200);
    expect(
      sellers.body.data.sellerOrders.find(
        (r: { id: string }) => r.id === order.id,
      ).offer_id,
    ).toBe(id);
    const sellerOrder = await f.api('GET', `/orders/${order.id}`, undefined, 0);
    expect(sellerOrder.status).toBe(200);
    expect(sellerOrder.body.data.offer_id).toBe(id);
    const before = await f.api('GET', path, undefined, 0);
    expect(before.body.data).toMatchObject({
      orderId: order.id,
      orderStatus: 'PLACED',
      paymentStatus: 'AWAITING_ADVANCE',
      advancePaymentRecord: null,
    });
    const payment = await simulatedAdvance(f, order);
    expect(payment.amount_minor).toBe('6400');
    const mine = await f.api(
      'GET',
      `/offers/mine?businessId=${f.businesses[0]}`,
      undefined,
      0,
    );
    const linked = mine.body.data.find((r: { id: string }) => r.id === id);
    expect(linked).toMatchObject({
      orderId: order.id,
      orderStatus: 'CONFIRMED',
      paymentStatus: 'ADVANCE_PAID_DEMO',
      advancePaymentRecord: { id: payment.id },
    });
    const paid = await f.api('GET', path);
    expect(paid.body.data).toMatchObject({
      paymentStatus: 'ADVANCE_PAID_DEMO',
      advancePaymentRecord: { amount_minor: '6400' },
    });
    const replay = await f.api('POST', `${path}/convert-to-order`, payload);
    expect(replay.status).toBe(200);
    expect(replay.body.data).toMatchObject({
      id: order.id,
      conversionReused: true,
    });
    const saved = await db.adminPool.query(
      `select (select count(*)::int from app.orders where offer_id=$1) as orders,(select available_qty::text from app.product_lots where id=$2) as stock,(select count(*)::int from app.stock_ledger where order_id=$3 and event_kind='ORDER_RESERVED') as reservations`,
      [id, f.lot, order.id],
    );
    expect(saved.rows[0]).toEqual({
      orders: 1,
      stock: '98.0000',
      reservations: 1,
    });
  });
});
