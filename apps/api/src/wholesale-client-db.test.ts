import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import catalogue from './routes/catalogue.js';
import carts from './routes/carts.js';
afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});
it('pins pack edits and atomically reorders mixed sellers with real RLS and declared on-demand supply', async () => {
  const users = Array.from({ length: 4 }, () => randomUUID()),
    businesses = Array.from({ length: 4 }, () => randomUUID()),
    lots = Array.from({ length: 3 }, () => randomUUID()),
    order = randomUUID();
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const i = Number(request.header('x-test-actor') ?? 0);
    actorContext.run(users[i]!, () => {
      (request as AuthedRequest).actor = {
        userId: users[i]!,
        sessionId: randomUUID(),
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(catalogue, carts, errorHandler);
  const server = app.listen(0);
  try {
    for (let i = 0; i < 4; i++) {
      await adminPool.query(
        'insert into better_auth."user"(id,name,email,"emailVerified") values($1,$2,$3,true)',
        [users[i], `Wholesale fixture ${i}`, `${users[i]}@example.test`],
      );
      await adminPool.query(
        "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,$3,'VENDOR',$4)",
        [
          businesses[i],
          `WHOLESALE-${businesses[i]}`,
          `Wholesale fixture ${i}`,
          users[i],
        ],
      );
      await adminPool.query(
        "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
        [businesses[i], users[i]],
      );
      await adminPool.query(
        "insert into app.business_capabilities(business_id,capability,status) values($1,$2,'ACTIVE') on conflict(business_id,capability) do update set status='ACTIVE'",
        [businesses[i], i === 0 || i === 3 ? 'BUYER' : 'SELLER'],
      );
    }
    for (let i = 0; i < 3; i++)
      await adminPool.query(
        "insert into app.product_lots(id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,units_per_pack,supply_mode,lead_time_days) values($1,$2,$3,$4,'KG',100,$5,1,'PUBLISHED',25,$6,$7)",
        [
          lots[i],
          `WHOLESALE-LOT-${lots[i]}`,
          businesses[i === 1 ? 2 : 1],
          `Fixture lot ${i}`,
          i === 2 ? 0 : 10,
          i === 2 ? 'ON_DEMAND' : 'STOCKED',
          i === 2 ? 1 : null,
        ],
      );
    await adminPool.query(
      "insert into app.orders(id,public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor,status) values($1,$2,$3,400,400,80,'DELIVERED')",
      [order, `WHOLESALE-ORDER-${order}`, businesses[0]],
    );
    for (let i = 0; i < 2; i++)
      await adminPool.query(
        "insert into app.order_items(order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor,units_per_pack_snapshot) values($1,$2,$3,'Historic lot','KG',2,100,200,25)",
        [order, businesses[i + 1], lots[i]],
      );
    const address = server.address();
    if (!address || typeof address === 'string') throw Error('No fixture port');
    const call = (method: string, path: string, body?: unknown, actor = 0) =>
      fetch(`http://127.0.0.1:${address.port}${path}`, {
        method,
        headers: {
          'content-type': 'application/json',
          'x-test-actor': String(actor),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(20000),
      });
    const original = await adminPool.query(
      'select version from app.product_lots where id=$1',
      [lots[0]],
    );
    const version = original.rows[0].version;
    const edited = await call(
      'PUT',
      `/lots/${lots[0]}/pack-size`,
      { unitsPerPack: 12.5, expectedVersion: version },
      1,
    );
    expect(edited.status, await edited.clone().text()).toBe(200);
    const saved = (await edited.json()).data;
    expect(saved.units_per_pack).toBe('12.5000');
    expect(saved.version).toBeGreaterThan(version);
    expect(
      (
        await call(
          'PUT',
          `/lots/${lots[0]}/pack-size`,
          { unitsPerPack: 50, expectedVersion: version },
          1,
        )
      ).status,
    ).toBe(409);
    expect(
      (
        await adminPool.query(
          'select units_per_pack from app.product_lots where id=$1',
          [lots[0]],
        )
      ).rows[0].units_per_pack,
    ).toBe('12.5000');
    const denied = await call(
      'PUT',
      `/lots/${lots[0]}/pack-size`,
      { unitsPerPack: 50, expectedVersion: saved.version },
      3,
    );
    expect(denied.status).toBe(403);
    const cleared = await call(
      'PUT',
      `/lots/${lots[0]}/pack-size`,
      { unitsPerPack: null, expectedVersion: saved.version },
      1,
    );
    expect(cleared.status).toBe(200);
    const nullPack = (await cleared.json()).data;
    expect(nullPack.units_per_pack).toBeNull();
    const restored = await call(
      'PUT',
      `/lots/${lots[0]}/pack-size`,
      { unitsPerPack: 25, expectedVersion: nullPack.version },
      1,
    );
    expect(restored.status).toBe(200);
    const reorder = `/cart/reorder/${order}`,
      body = { buyerBusinessId: businesses[0] };
    const [a, b] = await Promise.all([
      call('POST', reorder, body),
      call('POST', reorder, body),
    ]);
    expect(a.status, await a.clone().text()).toBe(200);
    expect(b.status, await b.clone().text()).toBe(200);
    const snapshot = () =>
      adminPool.query(
        'select i.lot_id,i.quantity from app.cart_items i join app.carts c on c.id=i.cart_id where c.auth_user_id=$1 and c.buyer_business_id=$2 order by i.lot_id',
        [users[0], businesses[0]],
      );
    expect((await snapshot()).rows).toHaveLength(2);
    expect((await snapshot()).rows.every((r) => r.quantity === '2.0000')).toBe(
      true,
    );
    await adminPool.query(
      'update app.product_lots set asking_price_minor=200 where id=$1',
      [lots[1]],
    );
    const before = (await snapshot()).rows;
    const changed = await call('POST', reorder, body);
    expect(changed.status).toBe(409);
    expect((await changed.json()).error.code).toBe('REORDER_CHANGED');
    expect((await snapshot()).rows).toEqual(before);
    await adminPool.query(
      'update app.product_lots set asking_price_minor=100,available_qty=1 where id=$1',
      [lots[1]],
    );
    expect((await call('POST', reorder, body)).status).toBe(409);
    expect((await snapshot()).rows).toEqual(before);
    await adminPool.query(
      'update app.product_lots set available_qty=10 where id=$1',
      [lots[1]],
    );
    expect(
      (await call('POST', reorder, { buyerBusinessId: businesses[3] }, 3))
        .status,
    ).toBe(404);
    const onDemand = await call('PUT', `/cart/items/${lots[2]}`, {
      buyerBusinessId: businesses[0],
      quantity: 50,
    });
    expect(onDemand.status, await onDemand.clone().text()).toBe(200);
    const readback = await call('GET', `/cart?businessId=${businesses[0]}`);
    expect(readback.status).toBe(200);
    const items = (await readback.json()).data.items;
    expect(
      items.find((r: { lot_id: string }) => r.lot_id === lots[2]),
    ).toMatchObject({
      supply_mode: 'ON_DEMAND',
      available_qty: '0.0000',
      quantity: '50.0000',
      units_per_pack: '25.0000',
    });
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await adminPool.query(
      'delete from app.cart_items where cart_id in(select id from app.carts where auth_user_id=any($1::text[]))',
      [users],
    );
    await adminPool.query(
      'delete from app.carts where auth_user_id=any($1::text[])',
      [users],
    );
    await adminPool.query('delete from app.order_items where order_id=$1', [
      order,
    ]);
    await adminPool.query('delete from app.orders where id=$1', [order]);
    await adminPool.query(
      'delete from app.product_lots where id=any($1::uuid[])',
      [lots],
    );
    await adminPool.query(
      'delete from app.business_capabilities where business_id=any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from app.business_memberships where business_id=any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from app.businesses where id=any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from better_auth."user" where id=any($1::text[])',
      [users],
    );
  }
});
