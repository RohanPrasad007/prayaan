import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it, vi } from 'vitest';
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
import {
  actorContext,
  adminPool,
  adminTransaction,
  authPool,
  pool,
} from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import catalogue from './routes/catalogue.js';
import orders from './routes/orders.js';
import packingProfiles from './routes/packing-profiles.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
assertIsolatedAdminFixture();

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('copies confirmed pickup and delivery versions into a booked order without later movement', async () => {
  const users = [randomUUID(), randomUUID()],
    businesses = [randomUUID(), randomUUID()];
  const locations = [randomUUID(), randomUUID()];
  let lotId: string | undefined,
    orderId: string | undefined,
    profileId: string | undefined;
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const index = Number(request.header('x-test-actor') ?? 0);
    actorContext.run(users[index]!, () => {
      (request as AuthedRequest).actor = {
        userId: users[index]!,
        sessionId: randomUUID(),
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(packingProfiles, catalogue, orders, errorHandler);
  const server = app.listen(0);
  try {
    for (const [index, user] of users.entries()) {
      await adminPool.query(
        'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
        [user, `Booking version test ${index}`, `${user}@example.test`],
      );
      await adminPool.query(
        `insert into app.businesses (id,public_ref,name,kind,created_by)
         values ($1,$2,$3,'VENDOR',$4)`,
        [
          businesses[index],
          `BOOK-LOC-${businesses[index]}`,
          `Booking location business ${index}`,
          user,
        ],
      );
      await adminPool.query(
        "insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'OWNER')",
        [businesses[index], user],
      );
      await adminPool.query(
        'insert into app.business_capabilities (business_id,capability) values ($1,$2)',
        [businesses[index], index === 0 ? 'SELLER' : 'BUYER'],
      );
      await adminPool.query(
        `insert into app.business_locations (id,business_id,kind,created_by)
         values ($1,$2,$3,$4)`,
        [
          locations[index],
          businesses[index],
          index === 0 ? 'PICKUP_GATE' : 'DELIVERY_GATE',
          user,
        ],
      );
      await adminPool.query(
        `insert into app.business_location_versions
         (location_id,version,label,city,address_line,pin_code,latitude,longitude,source,precision,
          confirmation_status,created_by,confirmed_by,confirmed_at)
         values ($1,1,$2,$3,$4,$5,$6,$7,'MANUAL_PIN','GATE','USER_CONFIRMED',$8,$8,now())`,
        [
          locations[index],
          index === 0 ? 'Seller gate' : 'Buyer gate',
          index === 0 ? 'Mumbai' : 'Navi Mumbai',
          index === 0 ? 'Warehouse Gate 2' : 'Buyer APMC Gate',
          index === 0 ? '400001' : '400703',
          index === 0 ? 19.075983 : 19.033,
          index === 0 ? 72.877655 : 73.029,
          user,
        ],
      );
    }
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const root = `http://127.0.0.1:${address.port}`;
    const send = (path: string, body: object, actor: number, key?: string) =>
      fetch(`${root}${path}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-test-actor': String(actor),
          ...(key ? { 'Idempotency-Key': key } : {}),
        },
        body: JSON.stringify(body),
      });
    const profile = await send(
      '/packing/profiles',
      {
        sellerBusinessId: businesses[0],
        saleUnitCode: 'KG',
        name: 'Gate booking carton',
        declaration: {
          packageType: 'carton',
          unitsPerPack: '1',
          lengthMm: 1000,
          widthMm: 600,
          heightMm: 400,
          grossWeightGrams: 12000,
          stackable: true,
        },
      },
      0,
    );
    expect(profile.status, await profile.clone().text()).toBe(201);
    profileId = (await profile.json()).data.id;
    const listing = await send(
      '/lots',
      {
        sellerBusinessId: businesses[0],
        title: 'Booked gate test',
        packingProfiles: [{ profileId, profileVersion: 1, isDefault: true }],
        unitCode: 'KG',
        askingPriceMinor: 100,
        availableQty: 10,
        minimumOrderQty: 1,
        originLocation: { locationId: locations[0], version: 1 },
      },
      0,
    );
    expect(listing.status, await listing.clone().text()).toBe(201);
    const lot = (await listing.json()).data;
    lotId = lot.id;
    expect(lot.origin_location).toMatchObject({
      sourceLocationId: locations[0],
      sourceLocationVersion: 1,
      city: 'Mumbai',
    });
    await adminPool.query(
      "update app.product_lots set status='PUBLISHED' where id=$1",
      [lotId],
    );
    const orderBody = {
      buyerBusinessId: businesses[1],
      items: [{ lotId, quantity: 1 }],
      destination: { locationId: locations[1], version: 1 },
    };
    expect(
      (
        await send(
          '/orders',
          {
            ...orderBody,
            destination: { locationId: locations[0], version: 1 },
          },
          1,
          randomUUID(),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await send(
          '/orders',
          {
            ...orderBody,
            destination: {
              city: 'Navi Mumbai',
              sourceLocationId: locations[1],
            },
          },
          1,
          randomUUID(),
        )
      ).status,
    ).toBe(400);
    const placed = await send('/orders', orderBody, 1, randomUUID());
    expect(placed.status, await placed.clone().text()).toBe(201);
    orderId = (await placed.json()).data.id;
    const shipment = await adminPool.query(
      'select origin,destination from app.consignments where order_id=$1',
      [orderId],
    );
    expect(shipment.rows[0].origin).toMatchObject({
      sourceLocationId: locations[0],
      sourceLocationVersion: 1,
      city: 'mumbai',
    });
    expect(shipment.rows[0].destination).toMatchObject({
      sourceLocationId: locations[1],
      sourceLocationVersion: 1,
      city: 'navi mumbai',
    });
    await adminPool.query(
      'update app.business_locations set current_version=2 where id=$1',
      [locations[1]],
    );
    await adminPool.query(
      `insert into app.business_location_versions
       (location_id,version,label,city,source,precision,confirmation_status,created_by)
       values ($1,2,'Buyer edited gate','Pune','MANUAL_TEXT','UNKNOWN','UNCONFIRMED',$2)`,
      [locations[1], users[1]],
    );
    expect((await send('/orders', orderBody, 1, randomUUID())).status).toBe(
      409,
    );
    const unchanged = await adminPool.query(
      'select destination from app.consignments where order_id=$1',
      [orderId],
    );
    expect(unchanged.rows[0].destination).toMatchObject({
      sourceLocationVersion: 1,
      city: 'navi mumbai',
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await adminTransaction(async (client) => {
      await client.query('set constraints all deferred');
      if (orderId) {
        await client.query(
          'delete from app.outbox_events where aggregate_id=$1',
          [orderId],
        );
        await client.query(
          'delete from app.freight_estimates where consignment_id in(select id from app.consignments where order_id=$1)',
          [orderId],
        );
        await client.query(
          'delete from app.consignment_packing_versions where consignment_id in(select id from app.consignments where order_id=$1)',
          [orderId],
        );
        await client.query('delete from app.stock_ledger where order_id=$1', [
          orderId,
        ]);
        await client.query('delete from app.consignments where order_id=$1', [
          orderId,
        ]);
        await client.query('delete from app.stock_ledger where order_id=$1', [
          orderId,
        ]);
        await client.query('delete from app.order_items where order_id=$1', [
          orderId,
        ]);
        await client.query('delete from app.orders where id=$1', [orderId]);
      }
      if (lotId) {
        await client.query(
          'delete from app.lot_packing_profiles where lot_id=$1',
          [lotId],
        );
        await client.query(
          'delete from app.listing_price_versions where lot_id=$1',
          [lotId],
        );
        await client.query(
          'delete from app.listing_supply_versions where lot_id=$1',
          [lotId],
        );
        await client.query('delete from app.stock_ledger where lot_id=$1', [
          lotId,
        ]);
        await client.query('delete from app.product_lots where id=$1', [lotId]);
      }
      if (profileId) {
        await client.query(
          'delete from app.seller_packing_profile_versions where profile_id=$1',
          [profileId],
        );
        await client.query(
          'delete from app.seller_packing_profiles where id=$1',
          [profileId],
        );
      }
      await client.query(
        'delete from app.idempotency_records where actor_user_id = any($1::text[])',
        [users],
      );
      await client.query(
        'delete from app.business_location_versions where location_id = any($1::uuid[])',
        [locations],
      );
      await client.query(
        'delete from app.business_locations where id = any($1::uuid[])',
        [locations],
      );
      await client.query(
        'delete from app.business_capabilities where business_id = any($1::uuid[])',
        [businesses],
      );
      await client.query(
        'delete from app.business_memberships where business_id = any($1::uuid[])',
        [businesses],
      );
      await client.query(
        'delete from app.businesses where id = any($1::uuid[])',
        [businesses],
      );
      await client.query(
        'delete from better_auth."user" where id = any($1::text[])',
        [users],
      );
    });
  }
}, 30_000);
