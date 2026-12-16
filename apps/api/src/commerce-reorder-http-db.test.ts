import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
import { createPackingFixture } from './testing/commerce-fixture.js';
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

it('books distinct Seller pack snapshots and reorders all lines atomically without partial writes when terms change', async () => {
  await fixture(async (f) => {
    const seller = randomUUID(),
      gate = randomUUID(),
      second = randomUUID();
    // Register every owned business/gate before setup so normal fixture cleanup
    // covers them even if a later assertion fails.
    f.businesses.push(seller);
    f.locations.push(gate);
    await db.adminTransaction(async (q) => {
      await q.query(
        "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,'Second isolated Seller','VENDOR',$3)",
        [seller, `REORDER-${seller}`, f.users[0]!.id],
      );
      await q.query(
        "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
        [seller, f.users[0]!.id],
      );
      await q.query(
        "insert into app.business_capabilities(business_id,capability) values($1,'SELLER')",
        [seller],
      );
      await q.query(
        "insert into app.business_locations(id,business_id,kind,created_by) values($1,$2,'PICKUP_GATE',$3)",
        [gate, seller, f.users[0]!.id],
      );
      await q.query(
        `insert into app.business_location_versions(location_id,version,label,city,address_line,pin_code,latitude,longitude,source,precision,confirmation_status,created_by,confirmed_by,confirmed_at)
        values($1,1,'Second Seller gate','Mumbai','Controlled second warehouse','400001',19.075983,72.877655,'MANUAL_PIN','GATE','USER_CONFIRMED',$2,$2,now())`,
        [gate, f.users[0]!.id],
      );
      await q.query(
        'update app.product_lots set units_per_pack=25,available_qty=100 where id=$1',
        [f.lot],
      );
      await q.query(
        `insert into app.product_lots(id,public_ref,seller_business_id,title,unit_code,units_per_pack,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
        values($1,$2,$3,'Second Seller lot','KG',10,20000,100,1,'PUBLISHED',$4)`,
        [
          second,
          `LOT-${second}`,
          seller,
          JSON.stringify({
            city: 'Mumbai',
            address: 'Controlled second warehouse',
            pincode: '400001',
            latitude: 19.075983,
            longitude: 72.877655,
            sourceLocationId: gate,
            sourceLocationVersion: 1,
          }),
        ],
      );
      await createPackingFixture(q, seller, f.users[0]!.id, 'KG', second);
    });
    const booked = await f.api('POST', '/orders', {
      ...f.body(),
      items: [
        { lotId: f.lot, quantity: 2 },
        { lotId: second, quantity: 3 },
      ],
    });
    expect(booked.status, JSON.stringify(booked.body)).toBe(201);
    const order = booked.body.data.id as string;
    const snapshots = await db.adminPool.query(
      'select lot_id,units_per_pack_snapshot from app.order_items where order_id=$1',
      [order],
    );
    expect(
      new Map(snapshots.rows.map((r) => [r.lot_id, r.units_per_pack_snapshot])),
    ).toEqual(
      new Map([
        [f.lot, '25.0000'],
        [second, '10.0000'],
      ]),
    );
    const path = `/cart/reorder/${order}`,
      input = { buyerBusinessId: f.businesses[1] };
    expect((await f.api('POST', path, input)).status).toBe(200);
    const cart = () => f.api('GET', `/cart?businessId=${f.businesses[1]}`);
    const success = await cart();
    expect(success.status).toBe(200);
    expect(
      new Map(
        success.body.data.items.map(
          (r: { lot_id: string; quantity: string }) => [r.lot_id, r.quantity],
        ),
      ),
    ).toEqual(
      new Map([
        [f.lot, '2.0000'],
        [second, '3.0000'],
      ]),
    );
    for (const lot of [f.lot, second])
      expect(
        (
          await f.api(
            'DELETE',
            `/cart/items/${lot}?businessId=${f.businesses[1]}`,
          )
        ).status,
      ).toBe(200);
    const assertNoPartialWrites = async () => {
      expect(await f.api('POST', path, input)).toMatchObject({
        status: 409,
        body: { error: { code: 'REORDER_CHANGED' } },
      });
      expect((await cart()).body.data.items).toEqual([]);
      const raw = await db.adminPool.query(
        'select count(*)::int as count from app.cart_items i join app.carts c on c.id=i.cart_id where c.auth_user_id=$1 and c.buyer_business_id=$2',
        [f.users[1]!.id, f.businesses[1]],
      );
      expect(raw.rows[0].count).toBe(0);
    };
    await db.adminPool.query(
      'update app.product_lots set asking_price_minor=25000 where id=$1',
      [second],
    );
    await assertNoPartialWrites();
    await db.adminPool.query(
      'update app.product_lots set asking_price_minor=20000,units_per_pack=12 where id=$1',
      [second],
    );
    await assertNoPartialWrites();
    await db.adminPool.query(
      'update app.product_lots set units_per_pack=10,available_qty=1 where id=$1',
      [second],
    );
    await assertNoPartialWrites();
    await db.adminPool.query(
      "update app.product_lots set available_qty=100,status='ARCHIVED' where id=$1",
      [second],
    );
    await assertNoPartialWrites();
    expect(
      (await f.api('POST', path, { buyerBusinessId: f.businesses[2] }, 2))
        .status,
    ).toBe(404);
  });
});
