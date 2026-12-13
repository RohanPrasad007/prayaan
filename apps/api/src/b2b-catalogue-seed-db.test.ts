import { createPackingFixture } from './testing/commerce-fixture.js';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import {
  actorContext,
  adminPool,
  adminTransaction,
  authPool,
  pool,
} from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import catalogue from './routes/catalogue.js';
import references from './routes/references.js';

const catalogueMigration = readFileSync(
  new URL(
    '../../../infra/database/migrations/20261208015000_canonical_goods_taxonomy.sql',
    import.meta.url,
  ),
  'utf8',
);
const catalogueJson = catalogueMigration.match(
  /\$catalogue\$(\[[\s\S]*?\])\$catalogue\$/,
)?.[1];
if (!catalogueJson)
  throw new Error('Canonical goods migration is missing its catalogue');
const canonicalGoods = JSON.parse(catalogueJson) as {
  category: string;
  subcategory: string;
  name: string;
}[];

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('serves the complete canonical goods catalogue and rejects archived service lots', async () => {
  const user = randomUUID();
  const business = randomUUID();
  let lotId: string | undefined;
  let profileId: string | undefined;
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    actorContext.run(user, () => {
      (request as AuthedRequest).actor = {
        userId: user,
        sessionId: randomUUID(),
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(references, catalogue, errorHandler);
  const server = app.listen(0);
  try {
    await adminPool.query(
      'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
      [user, 'B2B seed test', `${user}@example.test`],
    );
    await adminPool.query(
      `insert into app.businesses (id,public_ref,name,kind,created_by)
       values ($1,$2,'B2B seed seller','VENDOR',$3)`,
      [business, `B2B-SEED-${business}`, user],
    );
    await adminPool.query(
      `insert into app.business_memberships (business_id,auth_user_id,role)
       values ($1,$2,'OWNER')`,
      [business, user],
    );
    await adminPool.query(
      `insert into app.business_capabilities (business_id,capability)
       values ($1,'SELLER')`,
      [business],
    );
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const root = `http://127.0.0.1:${address.port}`;
    const categories = await fetch(`${root}/reference/commodity-categories`);
    expect(categories.status).toBe(200);
    const activeCategories = (await categories.json()).data as {
      name: string;
    }[];
    const canonicalCategories = new Set(
      canonicalGoods.map((row) => row.category),
    );
    expect(canonicalCategories.size).toBe(36);
    expect(
      [...canonicalCategories].every((name) =>
        activeCategories.some((row) => row.name === name),
      ),
    ).toBe(true);
    const commodities = await fetch(`${root}/reference/commodities`);
    expect(commodities.status).toBe(200);
    const seeded = (await commodities.json()).data;
    const canonicalKeys = new Set(
      canonicalGoods.map((row) =>
        JSON.stringify([row.category, row.subcategory, row.name]),
      ),
    );
    const activeKeys = new Set(
      seeded.map(
        (row: {
          category_name: string;
          subcategory_name: string;
          name: string;
        }) =>
          JSON.stringify([row.category_name, row.subcategory_name, row.name]),
      ),
    );
    expect(canonicalKeys.size).toBe(1464);
    expect([...canonicalKeys].every((key) => activeKeys.has(key))).toBe(true);
    expect(activeKeys.size).toBe(seeded.length);
    expect(
      seeded.every((row: { item_kind: string }) => row.item_kind === 'GOODS'),
    ).toBe(true);
    const goods = seeded.find(
      (row: {
        category_name: string;
        subcategory_name: string;
        name: string;
      }) =>
        row.category_name === 'Agricultural supplies' &&
        row.subcategory_name === 'Aquaculture' &&
        row.name === 'Fish feed',
    );
    const service = (
      await adminPool.query(
        "select id from app.commodities where specification_schema->>'itemKind'='SERVICE' and not active limit 1",
      )
    ).rows[0];
    profileId = await adminTransaction((q) =>
      createPackingFixture(q, business, user),
    );
    const base = {
      packingProfiles: [{ profileId, profileVersion: 1, isDefault: true }],
      sellerBusinessId: business,
      title: 'Confirmed test stock',
      unitCode: 'PIECE',
      askingPriceMinor: 500,
      availableQty: 10,
      minimumOrderQty: 1,
    };
    const post = (commodityId: string) =>
      fetch(`${root}/lots`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...base,
          commodityId,
          categoryId: goods.category_id,
          subcategoryName: goods.subcategory_name,
        }),
      });
    const denied = await post(service.id);
    expect(denied.status).toBe(422);
    expect((await denied.json()).error.code).toBe('INVALID_COMMODITY');
    const created = await post(goods.id);
    expect(created.status, await created.clone().text()).toBe(201);
    lotId = (await created.json()).data.id;
    await adminPool.query(
      "update app.product_lots set status='PUBLISHED' where id=$1",
      [lotId],
    );
    const filtered = await fetch(
      `${root}/lots?sellerBusinessId=${business}&categoryId=${goods.category_id}&subcategoryName=${encodeURIComponent(goods.subcategory_name)}`,
    );
    expect(filtered.status).toBe(200);
    expect(
      (await filtered.json()).data.map((row: { id: string }) => row.id),
    ).toContain(lotId);
  } finally {
    if (lotId) {
      await adminPool.query(
        'delete from app.lot_packing_profiles where lot_id=$1',
        [lotId],
      );
      await adminPool.query('delete from app.stock_ledger where lot_id=$1', [
        lotId,
      ]);
      await adminPool.query(
        'delete from app.listing_price_versions where lot_id=$1',
        [lotId],
      );
      await adminPool.query(
        'delete from app.listing_supply_versions where lot_id=$1',
        [lotId],
      );
      await adminPool.query('delete from app.product_lots where id=$1', [
        lotId,
      ]);
    }
    if (profileId)
      await adminTransaction(async (q) => {
        await q.query(
          'delete from app.seller_packing_profile_versions where profile_id=$1',
          [profileId],
        );
        await q.query('delete from app.seller_packing_profiles where id=$1', [
          profileId,
        ]);
      });
    await adminPool.query(
      'delete from app.business_capabilities where business_id=$1',
      [business],
    );
    await adminPool.query(
      'delete from app.business_memberships where business_id=$1',
      [business],
    );
    await adminPool.query('delete from app.businesses where id=$1', [business]);
    await adminPool.query('delete from better_auth."user" where id=$1', [user]);
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
