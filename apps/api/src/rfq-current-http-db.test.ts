import { randomUUID } from 'node:crypto';
import { roadRoute } from './road-routing.js';
import { closeExpiredRfqs } from './worker.js';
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
async function award(
  f: Fixture,
  buyer = 1,
  quantity = 2,
  pickup: string | null | undefined = f.locations[0],
) {
  const created = await f.api(
    'POST',
    '/rfqs',
    {
      buyerBusinessId: f.businesses[buyer],
      responseDueAt: new Date(Date.now() + 86400000).toISOString(),
      destination: f.body(buyer).destination,
      items: [
        { title: 'Negotiated lot', lotId: f.lot, quantity, unitCode: 'KG' },
      ],
    },
    buyer,
  );
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const id = created.body.data.id as string;
  expect((await f.api('POST', `/rfqs/${id}/publish`, {}, buyer)).status).toBe(
    200,
  );
  const detail = await f.api('GET', `/rfqs/${id}`, undefined, 0);
  expect(detail.status).toBe(200);
  const bid = await f.api(
    'POST',
    `/rfqs/${id}/bids`,
    {
      sellerBusinessId: f.businesses[0],
      validUntil: new Date(Date.now() + 86400000).toISOString(),
      ...(pickup ? { origin: { locationId: pickup, version: 1 } } : {}),
      items: [
        {
          rfqItemId: detail.body.data.items[0].id,
          quantity,
          unitPriceMinor: 9000,
        },
      ],
    },
    0,
  );
  expect(bid.status, JSON.stringify(bid.body)).toBe(201);
  const awarded = await f.api(
    'POST',
    `/rfqs/${id}/award`,
    { bidId: bid.body.data.id },
    buyer,
  );
  expect(awarded.status, JSON.stringify(awarded.body)).toBe(200);
  expect(awarded.body.data).toMatchObject({
    status: 'AWARDED',
    awarded_bid_id: bid.body.data.id,
  });
  return { id, bid: bid.body.data.id as string };
}

it('converts awarded goods at the agreed price with contact and pack snapshots and exactly one reservation', async () => {
  await fixture(async (f) => {
    await db.adminPool.query(
      'update app.product_lots set available_qty=100,units_per_pack=25 where id=$1',
      [f.lot],
    );
    const gate = randomUUID();
    f.locations.push(gate);
    await db.adminPool.query(
      "insert into app.business_locations(id,business_id,kind,created_by) values($1,$2,'PICKUP_GATE',$3)",
      [gate, f.businesses[0], f.users[0]!.id],
    );
    await db.adminPool.query(
      `insert into app.business_location_versions(location_id,version,label,city,address_line,pin_code,latitude,longitude,source,precision,confirmation_status,created_by,confirmed_by,confirmed_at)
      values($1,1,'Awarded pickup gate','Panvel','Controlled awarded warehouse','410206',19.027,73.12,'MANUAL_PIN','GATE','USER_CONFIRMED',$2,$2,now())`,
      [gate, f.users[0]!.id],
    );
    const rfq = await award(f, 1, 2, gate);
    vi.mocked(roadRoute).mockClear();
    const payload = {
      destination: f.body().destination,
      deliveryContact: {
        contactName: 'RFQ Receiver',
        contactPhone: '+919876543216',
      },
    };
    const path = `/rfqs/${rfq.id}/convert-to-order`;
    const converted = await f.api('POST', path, payload);
    expect(converted.status, JSON.stringify(converted.body)).toBe(201);
    expect(converted.body.data.goods_subtotal_minor).toBe('18000');
    expect(vi.mocked(roadRoute).mock.calls[0]![0]).toEqual({
      latitude: 19.027,
      longitude: 73.12,
    });
    const order = converted.body.data.id as string;
    const saved = await db.adminPool.query(
      'select rfq_id,rfq_bid_id from app.orders where id=$1',
      [order],
    );
    expect(saved.rows[0]).toEqual({ rfq_id: rfq.id, rfq_bid_id: rfq.bid });
    const contact = await db.adminPool.query(
      'select origin,destination from app.consignments where order_id=$1',
      [order],
    );
    expect(contact.rows[0].origin).toMatchObject({
      contactSource: 'MISSING',
      sourceLocationId: gate,
      sourceLocationVersion: 1,
      city: 'panvel',
    });
    expect(contact.rows[0].destination).toMatchObject({
      contactName: 'RFQ Receiver',
      contactPhone: '+919876543216',
      contactSource: 'BOOKING_OVERRIDE',
    });
    const line = await db.adminPool.query(
      'select unit_price_minor,units_per_pack_snapshot,rfq_bid_item_id from app.order_items where order_id=$1',
      [order],
    );
    const bidLine = await db.adminPool.query(
      'select id from app.rfq_bid_items where bid_id=$1',
      [rfq.bid],
    );
    expect(line.rows).toEqual([
      {
        unit_price_minor: '9000',
        units_per_pack_snapshot: '25.0000',
        rfq_bid_item_id: bidLine.rows[0].id,
      },
    ]);
    const replay = await f.api('POST', path, payload);
    expect(replay.status, JSON.stringify(replay.body)).toBe(200);
    expect(replay.body.data).toMatchObject({
      id: order,
      conversionReused: true,
    });
    const state = await db.adminPool.query(
      `select (select count(*)::int from app.orders where rfq_id=$1) as orders,(select count(*)::int from app.stock_ledger where order_id=$2 and event_kind='ORDER_RESERVED') as reservations,(select available_qty::text from app.product_lots where id=$3) as stock`,
      [rfq.id, order, f.lot],
    );
    expect(state.rows[0]).toEqual({
      orders: 1,
      reservations: 1,
      stock: '98.0000',
    });
    expect(converted.body.data.advance_schedule).toBe('UPFRONT_20_TOTAL');
    const freight = await db.adminPool.query(
      'select source from app.freight_estimates where consignment_id in(select id from app.consignments where order_id=$1)',
      [order],
    );
    expect(freight.rows).toEqual([{ source: 'PLATFORM_TARIFF' }]);
  });
});

it('serializes two independently awarded RFQs competing for the same stock without an FK lock upgrade deadlock', async () => {
  await fixture(async (f) => {
    const rfqs = [await award(f, 1, 7), await award(f, 2, 7)];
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
      requests = rfqs.map((r, i) =>
        f.api(
          'POST',
          `/rfqs/${r.id}/convert-to-order`,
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
      `select (select count(*)::int from app.orders where rfq_id=any($1::uuid[])) as orders,(select count(*)::int from app.stock_ledger where lot_id=$2 and event_kind='ORDER_RESERVED') as reservations,(select available_qty::text from app.product_lots where id=$2) as stock`,
      [rfqs.map((r) => r.id), f.lot],
    );
    expect(saved.rows[0]).toEqual({
      orders: 1,
      reservations: 1,
      stock: '3.0000',
    });
  });
});

it('rejects foreign Buyers and stale awarded pickup gates before provider work or reservation', async () => {
  await fixture(async (f) => {
    const rfq = await award(f);
    vi.mocked(roadRoute).mockClear();
    const path = `/rfqs/${rfq.id}/convert-to-order`,
      payload = { destination: f.body().destination };
    expect((await f.api('POST', path, payload, 2)).status).toBe(404);
    await db.adminTransaction(async (q) => {
      await q.query(
        `insert into app.business_location_versions(location_id,version,label,city,address_line,pin_code,latitude,longitude,source,precision,confirmation_status,created_by,confirmed_by,confirmed_at)
        values($1,2,'Changed pickup','Mumbai','Changed warehouse gate','400001',19.08,72.88,'MANUAL_PIN','GATE','USER_CONFIRMED',$2,$2,now())`,
        [f.locations[0], f.users[0]!.id],
      );
      await q.query(
        'update app.business_locations set current_version=2 where id=$1',
        [f.locations[0]],
      );
    });
    expect(await f.api('POST', path, payload)).toMatchObject({
      status: 409,
      body: { error: { code: 'STALE_LOCATION_VERSION' } },
    });
    expect(roadRoute).not.toHaveBeenCalled();
    const saved = await db.adminPool.query(
      `select (select count(*)::int from app.orders where rfq_id=$1) as orders,(select available_qty::text from app.product_lots where id=$2) as stock`,
      [rfq.id, f.lot],
    );
    expect(saved.rows[0]).toEqual({ orders: 0, stock: '10.0000' });
  });
});

it('retains listing-gate conversion for an accepted bid with no explicit pickup override', async () => {
  await fixture(async (f) => {
    const rfq = await award(f, 1, 2, null);
    vi.mocked(roadRoute).mockClear();
    const converted = await f.api('POST', `/rfqs/${rfq.id}/convert-to-order`, {
      destination: f.body().destination,
    });
    expect(converted.status, JSON.stringify(converted.body)).toBe(201);
    expect(converted.body.data.goods_subtotal_minor).toBe('18000');
    expect(vi.mocked(roadRoute).mock.calls[0]![0]).toEqual({
      latitude: 19.075983,
      longitude: 72.877655,
    });
    const cargo = await db.adminPool.query(
      'select origin from app.consignments where order_id=$1',
      [converted.body.data.id],
    );
    expect(cargo.rows[0].origin.sourceLocationId).toBe(f.locations[0]);
  });
});

it('keeps competing Seller bids private and immutable, expires only its owned RFQ and permits one Buyer award', async () => {
  await fixture(async (f) => {
    await db.adminPool.query(
      "insert into app.business_capabilities(business_id,capability) values($1,'SELLER')",
      [f.businesses[2]],
    );
    await db.adminPool.query(
      "update app.businesses set name=case when id=$1 then 'RFQ Seller A' else 'RFQ Seller B' end where id=any($2::uuid[])",
      [f.businesses[0], [f.businesses[0], f.businesses[2]]],
    );
    const create = () =>
      f.api('POST', '/rfqs', {
        buyerBusinessId: f.businesses[1],
        responseDueAt: new Date(Date.now() + 86400000).toISOString(),
        items: [{ title: 'Test grain', quantity: 10, unitCode: 'KG' }],
      });
    const created = await create();
    expect(created.status).toBe(201);
    const id = created.body.data.id as string,
      path = `/rfqs/${id}`;
    expect((await f.api('POST', `${path}/publish`, {})).status).toBe(200);
    const detail = await f.api('GET', path, undefined, 0);
    expect(detail.status).toBe(200);
    expect(detail.body.data.items).toHaveLength(1);
    const bid = (seller: number, price: number) =>
      f.api(
        'POST',
        `${path}/bids`,
        {
          sellerBusinessId: f.businesses[seller],
          validUntil: new Date(Date.now() + 86400000).toISOString(),
          items: [
            {
              rfqItemId: detail.body.data.items[0].id,
              quantity: 10,
              unitPriceMinor: price,
            },
          ],
        },
        seller,
      );
    const first = await bid(0, 100);
    expect(first.status, JSON.stringify(first.body)).toBe(201);
    await expect(
      db.actorContext.run(f.users[0]!.id, () =>
        db.pool.query(
          'update app.rfq_bids set total_minor=1,version=version+1 where id=$1',
          [first.body.data.id],
        ),
      ),
    ).rejects.toMatchObject({ code: '23514' });
    const hidden = await f.api('GET', `${path}/bids`, undefined, 2);
    expect(hidden.status).toBe(200);
    expect(hidden.body.data).toEqual([]);
    const second = await bid(2, 90);
    expect(second.status, JSON.stringify(second.body)).toBe(201);
    const own = await f.api('GET', `${path}/bids`, undefined, 0);
    expect(own.body.data.map((r: { id: string }) => r.id)).toEqual([
      first.body.data.id,
    ]);
    const all = await f.api('GET', `${path}/bids`);
    expect(all.status).toBe(200);
    expect(all.body.data.map((r: { id: string }) => r.id)).toEqual([
      first.body.data.id,
      second.body.data.id,
    ]);
    expect(
      all.body.data.map(
        (r: { seller_business_name: string }) => r.seller_business_name,
      ),
    ).toEqual(['RFQ Seller A', 'RFQ Seller B']);
    await db.adminPool.query(
      "update app.rfqs set response_due_at=now()-interval '1 second' where id=$1",
      [id],
    );
    // The worker is global. Fail before invoking it if another fixture has due
    // work; only this owned loopback RFQ may be changed by the deadline sweep.
    const due = await db.adminPool.query(
      "select id from app.rfqs where status='OPEN' and response_due_at<=now() order by id",
    );
    expect(due.rows).toEqual([{ id }]);
    await closeExpiredRfqs();
    expect((await f.api('GET', path)).body.data.status).toBe('CLOSED');
    const awarded = await f.api('POST', `${path}/award`, {
      bidId: second.body.data.id,
    });
    expect(awarded.status).toBe(200);
    expect(awarded.body.data).toMatchObject({
      status: 'AWARDED',
      awarded_bid_id: second.body.data.id,
    });
    const final = await f.api('GET', `${path}/bids`);
    expect(final.body.data.map((r: { status: string }) => r.status)).toEqual([
      'REJECTED',
      'ACCEPTED',
    ]);
    expect((await f.api('POST', `${path}/cancel`, {})).status).toBe(409);
    const draft = await create();
    expect(draft.status).toBe(201);
    const cancelled = await f.api(
      'POST',
      `/rfqs/${draft.body.data.id}/cancel`,
      {},
    );
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.status).toBe('CANCELLED');
  });
});
