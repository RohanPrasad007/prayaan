import { randomUUID } from 'node:crypto';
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

it('requires explicit dual-party offer actors and rejects same-business trade through HTTP and database guards', async () => {
  await fixture(async (f) => {
    await db.adminPool.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'MEMBER')",
      [f.businesses[1], f.users[0]!.id],
    );
    await db.adminPool.query(
      "insert into app.business_capabilities(business_id,capability) values($1,'BUYER')",
      [f.businesses[0]],
    );
    const body = {
      lotId: f.lot,
      buyerBusinessId: f.businesses[1],
      validUntil: new Date(Date.now() + 86400000).toISOString(),
      items: [{ lotId: f.lot, quantity: 2, unitPriceMinor: 10000 }],
    };
    expect(await f.api('POST', '/offers', body, 0)).toMatchObject({
      status: 400,
      body: { error: { code: 'BUSINESS_ID_REQUIRED' } },
    });
    const created = await f.api(
      'POST',
      '/offers',
      { ...body, proposedByBusinessId: f.businesses[1] },
      0,
    );
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expect(created.body.data).toMatchObject({
      status: 'OPEN',
      proposed_by_business_id: f.businesses[1],
    });
    const path = `/offers/${created.body.data.id}/respond`;
    expect(
      await f.api('POST', path, { responseType: 'REJECT' }, 0),
    ).toMatchObject({
      status: 400,
      body: { error: { code: 'BUSINESS_ID_REQUIRED' } },
    });
    expect(
      await f.api(
        'POST',
        path,
        { responseType: 'REJECT', businessId: f.businesses[1] },
        0,
      ),
    ).toMatchObject({
      status: 403,
      body: { error: { code: 'WRONG_OFFER_ACTOR' } },
    });
    const rejected = await f.api(
      'POST',
      path,
      { responseType: 'REJECT', businessId: f.businesses[0] },
      0,
    );
    expect(rejected.status, JSON.stringify(rejected.body)).toBe(200);
    expect(rejected.body.data.status).toBe('REJECTED');
    expect(
      await f.api(
        'PUT',
        `/cart/items/${f.lot}`,
        { buyerBusinessId: f.businesses[0], quantity: 2 },
        0,
      ),
    ).toMatchObject({ status: 400, body: { error: { code: 'SELF_TRADE' } } });
    expect(
      await f.api(
        'POST',
        '/orders',
        { ...f.body(), buyerBusinessId: f.businesses[0] },
        0,
      ),
    ).toMatchObject({ status: 400, body: { error: { code: 'SELF_TRADE' } } });
    const q = await db.adminPool.connect();
    try {
      await q.query('begin');
      const cart = await q.query(
        'insert into app.carts(buyer_business_id,auth_user_id) values($1,$2) returning id',
        [f.businesses[0], f.users[0]!.id],
      );
      await expect(
        q.query(
          'insert into app.cart_items(cart_id,lot_id,quantity) values($1,$2,2)',
          [cart.rows[0].id, f.lot],
        ),
      ).rejects.toMatchObject({ code: '23514' });
      await q.query('rollback');
      await q.query('begin');
      const order = await q.query(
        'insert into app.orders(public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor) values($1,$2,10000,10000,2000) returning id',
        [`SELF-${randomUUID()}`, f.businesses[0]],
      );
      await expect(
        q.query(
          "insert into app.order_items(order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor) values($1,$2,$3,'Controlled self trade','KG',1,10000,10000)",
          [order.rows[0].id, f.businesses[0], f.lot],
        ),
      ).rejects.toMatchObject({ code: '23514' });
    } finally {
      await q.query('rollback');
      q.release();
    }
    const saved = await db.adminPool.query(
      'select status,proposed_by_business_id from app.offers where id=$1',
      [created.body.data.id],
    );
    expect(saved.rows[0]).toEqual({
      status: 'REJECTED',
      proposed_by_business_id: f.businesses[1],
    });
  });
});
