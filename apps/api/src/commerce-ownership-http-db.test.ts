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

it('records a Seller adjustment with its exact resulting balance and rejects another account', async () => {
  await fixture(async (f) => {
    const denied = await f.api(
      'POST',
      `/lots/${f.lot}/quantity`,
      { availableQty: 99 },
      2,
    );
    expect(denied.status, JSON.stringify(denied.body)).toBe(403);
    const updated = await f.api(
      'POST',
      `/lots/${f.lot}/quantity`,
      { availableQty: 11 },
      0,
    );
    expect(updated.status, JSON.stringify(updated.body)).toBe(200);
    const ledger = await db.adminPool.query(
      'select event_kind,delta_qty::text,balance_qty::text,actor_user_id from app.stock_ledger where lot_id=$1',
      [f.lot],
    );
    expect(ledger.rows).toEqual([
      {
        event_kind: 'SELLER_ADJUSTMENT',
        delta_qty: '1.0000',
        balance_qty: '11.0000',
        actor_user_id: f.users[0]!.id,
      },
    ]);
    const saved = await db.adminPool.query(
      'select available_qty::text from app.product_lots where id=$1',
      [f.lot],
    );
    expect(saved.rows[0].available_qty).toBe('11.0000');
  });
});

it('creates a current packing-linked listing with exact opening stock and price history', async () => {
  await fixture(async (f) => {
    const created = await f.api(
      'POST',
      '/lots',
      {
        sellerBusinessId: f.businesses[0],
        title: 'Current opening ledger fixture',
        unitCode: 'KG',
        askingPriceMinor: 12500,
        availableQty: 12,
        minimumOrderQty: 1,
        originLocation: { locationId: f.locations[0], version: 1 },
        packingProfiles: [
          { profileId: f.profile, profileVersion: 1, isDefault: true },
        ],
      },
      0,
    );
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const id = created.body.data.id as string;
    const stock = await db.adminPool.query(
      'select event_kind,delta_qty::text,balance_qty::text from app.stock_ledger where lot_id=$1',
      [id],
    );
    const price = await db.adminPool.query(
      'select version,price_minor::text from app.listing_price_versions where lot_id=$1',
      [id],
    );
    expect(stock.rows).toEqual([
      {
        event_kind: 'LOT_CREATED',
        delta_qty: '12.0000',
        balance_qty: '12.0000',
      },
    ]);
    expect(price.rows).toEqual([{ version: 1, price_minor: '12500' }]);
  });
});

it('persists profile name changes and blocks the restricted identity without blocking another account', async () => {
  await fixture(async (f) => {
    expect((await f.api('GET', '/me', undefined, 0)).status).toBe(200);
    const updated = await f.api(
      'PATCH',
      '/me/profile',
      { displayName: 'Current Seller fixture' },
      0,
    );
    expect(updated.status, JSON.stringify(updated.body)).toBe(200);
    expect(updated.body.data.display_name).toBe('Current Seller fixture');
    await db.adminPool.query(
      "update app.profiles set status='RESTRICTED' where auth_user_id=$1",
      [f.users[0]!.id],
    );
    const denied = await f.api('GET', '/me', undefined, 0);
    expect(denied).toMatchObject({
      status: 403,
      body: { error: { code: 'PROFILE_RESTRICTED' } },
    });
    expect((await f.api('GET', '/me', undefined, 1)).status).toBe(200);
    await db.adminPool.query(
      "update app.profiles set status='ACTIVE' where auth_user_id=$1",
      [f.users[0]!.id],
    );
    const readback = await f.api('GET', '/me', undefined, 0);
    expect(readback.status).toBe(200);
    expect(readback.body.data.profile.display_name).toBe(
      'Current Seller fixture',
    );
  });
});

it('keeps reference/cart/listing reads usable while isolating another business account', async () => {
  await fixture(async (f) => {
    const units = await f.api('GET', '/reference/units');
    expect(units.status).toBe(200);
    expect(Array.isArray(units.body.data)).toBe(true);
    const own = await f.api(
      'GET',
      `/lots/mine?businessId=${f.businesses[0]}`,
      undefined,
      0,
    );
    expect(own.status, JSON.stringify(own.body)).toBe(200);
    expect(own.body.data.some((lot: { id: string }) => lot.id === f.lot)).toBe(
      true,
    );
    expect(
      (await f.api('GET', `/lots/${f.lot}/stock`, undefined, 2)).status,
    ).toBe(403);
    const added = await f.api('PUT', `/cart/items/${f.lot}`, {
      buyerBusinessId: f.businesses[1],
      quantity: 2,
    });
    expect(added.status, JSON.stringify(added.body)).toBe(200);
    const cart = await f.api('GET', `/cart?businessId=${f.businesses[1]}`);
    expect(cart.status).toBe(200);
    expect(cart.body.data.items).toMatchObject([
      { lot_id: f.lot, quantity: '2.0000' },
    ]);
    expect(
      (await f.api('GET', `/cart?businessId=${f.businesses[1]}`, undefined, 2))
        .status,
    ).toBe(403);
    expect(
      (
        await f.api(
          'DELETE',
          `/cart/items/${f.lot}?businessId=${f.businesses[1]}`,
        )
      ).status,
    ).toBe(200);
    const empty = await f.api('GET', `/cart?businessId=${f.businesses[1]}`);
    expect(empty.body.data.items).toEqual([]);
  });
});

it('cleans owned committed rows after a case fails without replacing its original error', async () => {
  const failure = new Error('Controlled callback failure');
  let users: string[] = [];
  let businesses: string[] = [];
  await expect(
    fixture(async (f) => {
      users = f.users.map((user) => user.id);
      businesses = f.businesses;
      expect(
        (
          await f.api('PUT', `/cart/items/${f.lot}`, {
            buyerBusinessId: f.businesses[1],
            quantity: 2,
          })
        ).status,
      ).toBe(200);
      throw failure;
    }),
  ).rejects.toBe(failure);
  const remaining = await db.adminPool.query(
    `select
    (select count(*)::int from better_auth."user" where id=any($1::text[])) as users,
    (select count(*)::int from app.businesses where id=any($2::uuid[])) as businesses,
    (select count(*)::int from app.carts where auth_user_id=any($1::text[])) as carts,
    (select count(*)::int from app.product_lots where seller_business_id=any($2::uuid[])) as lots`,
    [users, businesses],
  );
  expect(remaining.rows[0]).toEqual({
    users: 0,
    businesses: 0,
    carts: 0,
    lots: 0,
  });
});
