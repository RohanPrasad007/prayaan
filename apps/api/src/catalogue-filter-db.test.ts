import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { adminPool, authPool, pool } from './db.js';
import catalogue from './routes/catalogue.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('filters published lots by category while keeping the unfiltered catalogue', async () => {
  const id = randomUUID();
  const userId = randomUUID();
  const businessId = randomUUID();
  const categories = [randomUUID(), randomUUID()];
  const commodities = [randomUUID(), randomUUID(), randomUUID()];
  const lots = [randomUUID(), randomUUID(), randomUUID()];
  const server = express().use(catalogue).listen(0);
  try {
    await adminPool.query(
      'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
      [userId, 'Catalogue filter test', `${id}@example.test`],
    );
    await adminPool.query(
      `insert into app.businesses (id,public_ref,name,kind,created_by)
      values ($1,$2,'Catalogue filter seller','VENDOR',$3)`,
      [businessId, `TEST-${id}`, userId],
    );
    for (let i = 0; i < 2; i += 1) {
      await adminPool.query(
        `insert into app.commodity_categories (id,code,name) values ($1,$2,$3)`,
        [categories[i], `TEST-CAT-${id}-${i}`, `Test category ${i}`],
      );
    }
    for (let i = 0; i < 3; i += 1) {
      await adminPool.query(
        `insert into app.commodities (id,category_id,code,name,specification_schema)
         values ($1,$2,$3,$4,$5::jsonb)`,
        [
          commodities[i],
          categories[i === 2 ? 0 : i],
          `TEST-COM-${id}-${i}`,
          'Shared commodity',
          JSON.stringify({ subcategory: i === 2 ? 'Other grain' : 'Grain' }),
        ],
      );
      await adminPool.query(
        `insert into app.product_lots
        (id,public_ref,seller_business_id,commodity_id,title,unit_code,asking_price_minor,
         available_qty,minimum_order_qty,status) values ($1,$2,$3,$4,$5,'KG',100,10,1,'PUBLISHED')`,
        [
          lots[i],
          `TEST-LOT-${id}-${i}`,
          businessId,
          commodities[i],
          `Category filter test ${i}`,
        ],
      );
    }
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const url = `http://127.0.0.1:${address.port}/lots?sellerBusinessId=${businessId}`;
    const all = await fetch(url);
    expect(all.status).toBe(200);
    const allBody = await all.json();
    expect(allBody.data.map((row: { id: string }) => row.id).sort()).toEqual(
      [...lots].sort(),
    );

    const filtered = await fetch(`${url}&categoryId=${categories[0]}`);
    expect(filtered.status).toBe(200);
    expect(
      (await filtered.json()).data.map((row: { id: string }) => row.id).sort(),
    ).toEqual([lots[0], lots[2]].sort());

    const sharedName = await fetch(`${url}&commodityName=shared%20commodity`);
    expect(sharedName.status).toBe(200);
    expect(
      (await sharedName.json()).data
        .map((row: { id: string }) => row.id)
        .sort(),
    ).toEqual([...lots].sort());

    const nameInCategory = await fetch(
      `${url}&categoryId=${categories[0]}&commodityName=Shared%20commodity`,
    );
    expect(nameInCategory.status).toBe(200);
    expect(
      (await nameInCategory.json()).data.map((row: { id: string }) => row.id).sort(),
    ).toEqual([lots[0], lots[2]].sort());

    const absent = await fetch(`${url}&categoryId=${randomUUID()}`);
    expect(absent.status).toBe(200);
    expect((await absent.json()).data).toEqual([]);

    const bySubcategory = await fetch(`${url}&categoryId=${categories[0]}&subcategoryName=Other%20grain`);
    expect(bySubcategory.status).toBe(200);
    expect((await bySubcategory.json()).data.map((row: { id: string }) => row.id)).toEqual([lots[2]]);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await adminPool.query(
      'delete from app.product_lots where id = any($1::uuid[])',
      [lots],
    );
    await adminPool.query(
      'delete from app.commodities where id = any($1::uuid[])',
      [commodities],
    );
    await adminPool.query(
      'delete from app.commodity_categories where id = any($1::uuid[])',
      [categories],
    );
    await adminPool.query('delete from app.businesses where id=$1', [
      businessId,
    ]);
    await adminPool.query('delete from better_auth."user" where id=$1', [
      userId,
    ]);
  }
});
