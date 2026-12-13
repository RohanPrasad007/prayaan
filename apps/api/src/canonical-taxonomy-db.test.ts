import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { adminPool, authPool, pool } from './db.js';
const source = readFileSync(
  new URL(
    '../../../infra/database/migrations/20261208015000_canonical_goods_taxonomy.sql',
    import.meta.url,
  ),
  'utf8',
);
it('covers every goods path in the reviewed workbook export, with services excluded', () => {
  const rows = readFileSync(
    new URL('../../../data/reference/vt-catalogue.tsv', import.meta.url),
    'utf8',
  )
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => {
      const [category, subcategory, name] = line.split('\t');
      return { category, subcategory, name };
    });
  const goods = rows.filter(
    (r) => r.category !== 'Business services (non-physical)',
  );
  const staged = JSON.parse(source.split('$catalogue$')[1]!);
  expect(rows).toHaveLength(1509);
  expect(goods).toHaveLength(1464);
  expect(new Set(goods.map((r) => r.category)).size).toBe(36);
  expect(staged).toEqual(goods);
});
afterAll(async () => {
  await Promise.all([adminPool.end(), authPool.end(), pool.end()]);
});
it('reconciles both seeds, preserves referenced IDs/history, archives unmatched/services and is repeatable', async () => {
  const c = await adminPool.connect();
  const schema = 'tax_test_' + randomUUID().replaceAll('-', '');
  try {
    await c.query('begin');
    await c.query(`create schema ${schema}`);
    await c.query(`create table ${schema}.commodity_categories(id uuid primary key default gen_random_uuid(),code text unique not null,name text not null,active boolean not null default true);
   create table ${schema}.commodities(id uuid primary key default gen_random_uuid(),code text unique not null,name text not null,category_id uuid references ${schema}.commodity_categories,specification_schema jsonb not null default '{}',active boolean not null default true);
   create table ${schema}.product_lots(id uuid primary key default gen_random_uuid(),category_id uuid references ${schema}.commodity_categories,commodity_id uuid references ${schema}.commodities,title text);
   create table ${schema}.extra_references(id uuid primary key default gen_random_uuid(),commodity_id uuid references ${schema}.commodities,history text);`);
    const cats = (
      await c.query(
        `insert into ${schema}.commodity_categories(code,name) values('SWCAT-test','Agricultural supplies'),('B2B_CAT_test','Agricultural supplies'),('custom','Legacy extra'),('services','Business services (non-physical)') returning *`,
      )
    ).rows;
    const items = (
      await c.query(
        `insert into ${schema}.commodities(code,name,category_id,specification_schema) values
    ('SWTYPE-test','Fish feed',$1,'{"subcategory":"Aquaculture"}'),('B2B_ITEM_test','Fish feed',$2,'{"subcategory":"Aquaculture"}'),
    ('extra','Legacy extra',$3,'{}'),('service','Service test',$4,'{"itemKind":"SERVICE"}') returning *`,
        cats.map((x) => x.id),
      )
    ).rows;
    await c.query(
      `insert into ${schema}.product_lots(category_id,commodity_id,title) values($1,$2,'Preserve listing')`,
      [cats[1].id, items[1].id],
    );
    await c.query(
      `insert into ${schema}.extra_references(commodity_id,history) values($1,'Immutable history')`,
      [items[0].id],
    );
    const sql = source.replaceAll('app.', schema + '.');
    await c.query('savepoint conflicting_references');
    await c.query(
      `create unique index reference_collision on ${schema}.extra_references(commodity_id,history)`,
    );
    await c.query(
      `insert into ${schema}.extra_references(commodity_id,history) values($1,'Collision'),($2,'Collision')`,
      [items[0].id, items[1].id],
    );
    await expect(c.query(sql)).rejects.toMatchObject({ code: '23505' });
    await c.query('rollback to savepoint conflicting_references');
    expect(
      (await c.query(`select count(*)::int as n from ${schema}.commodities`))
        .rows[0].n,
    ).toBe(4);
    await c.query(sql);
    const first = (
      await c.query(
        `select id,category_id from ${schema}.commodities where active order by id`,
      )
    ).rows;
    expect(first).toHaveLength(1464);
    expect(
      (await c.query(`select * from ${schema}.product_lots`)).rows[0],
    ).toMatchObject({ title: 'Preserve listing', category_id: cats[1].id });
    expect(
      (
        await c.query(
          `select count(distinct commodity_id)::int as n from (select commodity_id from ${schema}.product_lots union all select commodity_id from ${schema}.extra_references) x`,
        )
      ).rows[0].n,
    ).toBe(1);
    expect(
      (
        await c.query(
          `select active from ${schema}.commodities where id in ($1,$2)`,
          [items[2].id, items[3].id],
        )
      ).rows.every((x) => !x.active),
    ).toBe(true);
    expect(
      (await c.query(`select history from ${schema}.extra_references`)).rows[0]
        .history,
    ).toBe('Immutable history');
    // Temporary maps are transaction-local; remove them between simulated seed invocations.
    await c.query(
      'drop table taxonomy_goods,taxonomy_refs,taxonomy_category_map,taxonomy_commodity_map',
    );
    await c.query(sql);
    expect(
      (
        await c.query(
          `select id,category_id from ${schema}.commodities where active order by id`,
        )
      ).rows,
    ).toEqual(first);
    await c.query('savepoint duplicate');
    await expect(
      c.query(
        `insert into ${schema}.commodity_categories(code,name) values('another-code','  AGRICULTURAL SUPPLIES  ')`,
      ),
    ).rejects.toMatchObject({ code: '23505' });
    await c.query('rollback to savepoint duplicate');
    await c.query('savepoint duplicate_item');
    await expect(
      c.query(
        `insert into ${schema}.commodities(code,name,category_id,specification_schema) select 'another-item',upper(name),category_id,specification_schema from ${schema}.commodities where active limit 1`,
      ),
    ).rejects.toMatchObject({ code: '23505' });
    await c.query('rollback to savepoint duplicate_item');
  } finally {
    await c.query('rollback');
    c.release();
  }
});
