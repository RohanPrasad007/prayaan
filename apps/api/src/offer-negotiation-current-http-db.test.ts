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

it('supports Buyer-initiated offers, enriched lists, private replay-safe chat and Seller counters', async () => {
  await fixture(async (f) => {
    const lot = randomUUID();
    await db.adminPool.query(
      "update app.businesses set name=case when id=$1 then 'Current Seller' else 'Current Buyer' end where id=any($2::uuid[])",
      [f.businesses[0], f.businesses.slice(0, 2)],
    );
    await db.adminTransaction(async (q) => {
      await q.query(
        `insert into app.product_lots(id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
        select $1,$2,seller_business_id,'Direct trade lot','MT',250000,100,1,'PUBLISHED',origin_location from app.product_lots where id=$3`,
        [lot, `LOT-${lot}`, f.lot],
      );
      await createPackingFixture(
        q,
        f.businesses[0]!,
        f.users[0]!.id,
        'MT',
        lot,
      );
    });
    const created = await f.api('POST', '/offers', {
      lotId: lot,
      buyerBusinessId: f.businesses[1],
      validUntil: new Date(Date.now() + 86400000).toISOString(),
      items: [{ lotId: lot, quantity: 10, unitPriceMinor: 240000 }],
      message: 'Can you supply ten MT?',
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expect(created.body.data.status).toBe('OPEN');
    const id = created.body.data.id as string;
    const listed = await f.api('GET', `/offers?businessId=${f.businesses[1]}`);
    expect(listed.status).toBe(200);
    const offer = listed.body.data.find((r: { id: string }) => r.id === id);
    expect(offer).toMatchObject({
      buyer_business_name: 'Current Buyer',
      seller_business_name: 'Current Seller',
      lot_title: 'Direct trade lot',
      unit_code: 'MT',
      agreedUnitPriceMinor: '240000',
      agreedQuantity: '10.0000',
      advanceDueMinor: '480000',
      termsSnapshot: { totalMinor: '2400000' },
    });
    expect(offer.items[0]).toMatchObject({
      lot_title: 'Direct trade lot',
      unit_code: 'MT',
      quantity: '10.0000',
      unit_price_minor: '240000',
      line_total_minor: '2400000',
    });
    const path = `/offers/${id}/messages`,
      key = randomUUID(),
      body = { message: 'Can the truck collect on Monday?' };
    const first = await f.api('POST', path, body, 1, key);
    expect(first.status).toBe(201);
    const replay = await f.api('POST', path, body, 1, key);
    expect(replay.body.data.id).toBe(first.body.data.id);
    const second = await f.api(
      'POST',
      path,
      { message: 'Yes, Monday works.' },
      0,
    );
    expect(second.status).toBe(201);
    const messages = await f.api('GET', path, undefined, 0);
    expect(messages.status).toBe(200);
    expect(messages.body.data.map((r: { id: string }) => r.id)).toEqual([
      first.body.data.id,
      second.body.data.id,
    ]);
    expect((await f.api('GET', path, undefined, 2)).status).toBe(404);
    expect((await f.api('POST', path, { message: 'Outsider' }, 2)).status).toBe(
      404,
    );
    const incoming = await f.api(
      'GET',
      `/offers/open?businessId=${f.businesses[0]}`,
      undefined,
      0,
    );
    expect(incoming.body.data.map((r: { id: string }) => r.id)).toContain(id);
    const detail = await f.api('GET', `/offers/${id}`, undefined, 0);
    expect(detail.body.data.versions[0].terms_snapshot).toMatchObject({
      message: 'Can you supply ten MT?',
    });
    expect(detail.body.data.messages).toHaveLength(2);
    const counter = await f.api(
      'POST',
      `/offers/${id}/respond`,
      {
        responseType: 'COUNTEROFFER',
        expectedVersion: 1,
        items: [{ lotId: lot, quantity: 10, unitPriceMinor: 245000 }],
      },
      0,
    );
    expect(counter.status, JSON.stringify(counter.body)).toBe(200);
    expect(counter.body.data).toMatchObject({
      status: 'COUNTERED',
      version: 2,
      total_minor: '2450000',
    });
  });
});

it('converts exact countered multi-lot terms once with current packing, fixed freight and committed stock', async () => {
  await fixture(async (f) => {
    const second = randomUUID();
    await db.adminTransaction(async (q) => {
      await q.query(
        'update app.product_lots set available_qty=100 where id=$1',
        [f.lot],
      );
      await q.query(
        `insert into app.product_lots(id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
        select $1,$2,seller_business_id,'Multi-lot B','KG',20000,100,1,'PUBLISHED',origin_location from app.product_lots where id=$3`,
        [second, `LOT-${second}`, f.lot],
      );
      await createPackingFixture(
        q,
        f.businesses[0]!,
        f.users[0]!.id,
        'KG',
        second,
      );
    });
    const items = [
      { lotId: f.lot, quantity: 2, unitPriceMinor: 9000 },
      { lotId: second, quantity: 3, unitPriceMinor: 19000 },
    ];
    const created = await f.api(
      'POST',
      '/offers',
      {
        lotId: f.lot,
        buyerBusinessId: f.businesses[1],
        validUntil: new Date(Date.now() + 86400000).toISOString(),
        items,
      },
      0,
    );
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expect(created.body.data.total_minor).toBe('75000');
    const id = created.body.data.id as string,
      path = `/offers/${id}`;
    expect((await f.api('POST', `${path}/publish`, {}, 0)).status).toBe(200);
    const revised = [
      { lotId: f.lot, quantity: 2, unitPriceMinor: 8500 },
      { lotId: second, quantity: 3, unitPriceMinor: 18000 },
    ];
    const counter = await f.api('POST', `${path}/respond`, {
      responseType: 'COUNTEROFFER',
      expectedVersion: 1,
      items: revised,
    });
    expect(counter.status, JSON.stringify(counter.body)).toBe(200);
    expect(counter.body.data.total_minor).toBe('71000');
    expect(
      (
        await f.api(
          'POST',
          `${path}/respond`,
          { responseType: 'ACCEPT', expectedVersion: 1 },
          0,
        )
      ).status,
    ).toBe(409);
    const accepted = await f.api(
      'POST',
      `${path}/respond`,
      { responseType: 'ACCEPT', expectedVersion: 2 },
      0,
    );
    expect(accepted.status, JSON.stringify(accepted.body)).toBe(200);
    expect(accepted.body.data.status).toBe('ACCEPTED');
    const proforma = await f.api('GET', path, undefined, 0);
    expect(proforma.body.data).toMatchObject({
      agreedUnitPriceMinor: null,
      advanceDueMinor: '14200',
      termsSnapshot: { totalMinor: '71000' },
    });
    expect(proforma.body.data.items).toHaveLength(2);
    const payload = { destination: f.body().destination };
    const converted = await f.api('POST', `${path}/convert-to-order`, payload);
    expect(converted.status, JSON.stringify(converted.body)).toBe(201);
    const order = converted.body.data.id as string;
    expect(converted.body.data.goods_subtotal_minor).toBe('71000');
    const lines = await db.adminPool.query(
      'select lot_id,quantity,unit_price_minor,offer_version_id from app.order_items where order_id=$1',
      [order],
    );
    expect(
      new Map(
        lines.rows.map((r) => [
          r.lot_id,
          {
            quantity: r.quantity,
            price: r.unit_price_minor,
            version: r.offer_version_id,
          },
        ]),
      ),
    ).toEqual(
      new Map([
        [
          f.lot,
          {
            quantity: '2.0000',
            price: '8500',
            version: accepted.body.data.accepted_version_id,
          },
        ],
        [
          second,
          {
            quantity: '3.0000',
            price: '18000',
            version: accepted.body.data.accepted_version_id,
          },
        ],
      ]),
    );
    const replay = await f.api('POST', `${path}/convert-to-order`, payload);
    expect(replay.status, JSON.stringify(replay.body)).toBe(200);
    expect(replay.body.data).toMatchObject({
      id: order,
      conversionReused: true,
    });
    const state = await db.adminPool.query(
      `select (select count(*)::int from app.orders where offer_id=$1) as orders,(select count(*)::int from app.stock_ledger where order_id=$2 and event_kind='ORDER_RESERVED') as reservations`,
      [id, order],
    );
    expect(state.rows[0]).toEqual({ orders: 1, reservations: 2 });
    const stock = await db.adminPool.query(
      'select id,available_qty from app.product_lots where id=any($1::uuid[])',
      [[f.lot, second]],
    );
    expect(new Map(stock.rows.map((r) => [r.id, r.available_qty]))).toEqual(
      new Map([
        [f.lot, '98.0000'],
        [second, '97.0000'],
      ]),
    );
    const freight = await db.adminPool.query(
      'select source from app.freight_estimates where consignment_id in(select id from app.consignments where order_id=$1)',
      [order],
    );
    expect(freight.rows).toEqual([{ source: 'PLATFORM_TARIFF' }]);
    expect(converted.body.data.advance_schedule).toBe('UPFRONT_20_TOTAL');
  });
});
it('serializes independent accepted offers competing for stock without a foreign-key lock upgrade deadlock', async () => {
  await fixture(async (f) => {
    const agreements: string[] = [];
    for (const buyer of [1, 2]) {
      const created = await f.api(
        'POST',
        '/offers',
        {
          lotId: f.lot,
          buyerBusinessId: f.businesses[buyer],
          validUntil: new Date(Date.now() + 86400000).toISOString(),
          items: [{ lotId: f.lot, quantity: 7, unitPriceMinor: 9000 }],
        },
        buyer,
      );
      expect(created.status, JSON.stringify(created.body)).toBe(201);
      const id = created.body.data.id as string;
      const accepted = await f.api(
        'POST',
        `/offers/${id}/respond`,
        { responseType: 'ACCEPT', expectedVersion: 1 },
        0,
      );
      expect(accepted.status, JSON.stringify(accepted.body)).toBe(200);
      agreements.push(id);
    }
    const login = (await db.pool.query('select session_user as name')).rows[0]
      .name;
    const blocker = await db.adminPool.connect();
    let requests: ReturnType<typeof f.api>[] = [];
    try {
      await blocker.query('begin');
      await blocker.query(
        'select id from app.product_lots where id=$1 for no key update',
        [f.lot],
      );
      requests = agreements.map((id, i) =>
        f.api(
          'POST',
          `/offers/${id}/convert-to-order`,
          { destination: f.body(i + 1).destination },
          i + 1,
        ),
      );
      const deadline = Date.now() + 10000;
      let count = 0;
      while (count < 2 && Date.now() < deadline) {
        count = (
          await db.adminPool.query(
            "select count(*)::int as n from pg_stat_activity where datname=current_database() and usename=$1 and wait_event_type='Lock' and query ilike '%from app.product_lots%for%update%'",
            [login],
          )
        ).rows[0].n;
        if (count < 2) await new Promise((resolve) => setTimeout(resolve, 10));
      }
      expect(
        count,
        'Both runtime conversion transactions must reach the stock lock before release',
      ).toBe(2);
    } finally {
      await blocker.query('rollback');
      blocker.release();
      await Promise.allSettled(requests);
    }
    const replies = await Promise.all(requests);
    expect(
      replies.map((r) => r.status).sort(),
      JSON.stringify(replies),
    ).toEqual([201, 409]);
    expect(replies.find((r) => r.status === 409)!.body.error.code).toBe(
      'LOT_CHANGED',
    );
    const saved = await db.adminPool.query(
      `select (select count(*)::int from app.orders where offer_id=any($1::uuid[])) as orders,(select count(*)::int from app.stock_ledger where lot_id=$2 and event_kind='ORDER_RESERVED') as reservations,(select available_qty::text from app.product_lots where id=$2) as stock`,
      [agreements, f.lot],
    );
    expect(saved.rows[0]).toEqual({
      orders: 1,
      reservations: 1,
      stock: '3.0000',
    });
  });
});
