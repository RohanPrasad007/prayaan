import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, afterEach, expect, it, vi } from 'vitest';
import { adminPool, authPool, pool } from './db.js';
import { config } from './config.js';
import references from './routes/references.js';

const nativeFetch = globalThis.fetch;
const previousKey = config.DATA_GOV_IN_API_KEY;
const previousResource = config.AGMARKNET_RESOURCE_ID;
afterEach(() => {
  config.DATA_GOV_IN_API_KEY = previousKey;
  config.AGMARKNET_RESOURCE_ID = previousResource;
  vi.unstubAllGlobals();
});
afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('keeps the mapping readable by the runtime role and returns UNMAPPED without inventing a price', async () => {
  const access = await pool.query<{ can_read: boolean }>(
    "select has_table_privilege(current_user,'app.market_commodity_mappings','SELECT') as can_read",
  );
  expect(access.rows[0]?.can_read).toBe(true);
  const server = express().use(references).listen(0);
  try {
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const response = await fetch(
      `http://127.0.0.1:${address.port}/reference/market-prices/mapped?commodityId=${randomUUID()}&unitCode=KG`,
    );
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result).toMatchObject({
      data: [],
      mapping: null,
      status: 'UNMAPPED',
      sourceMode: 'UNAVAILABLE',
      hasMore: false,
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

it('reads an operator mapping, filters variety, and converts a live source row', async () => {
  const fixtureId = randomUUID();
  const category = await adminPool.query<{ id: string }>(
    `insert into app.commodity_categories (code,name)
     values ($1,'Integration test category') returning id`,
    [`TEST-${fixtureId}`],
  );
  const commodity = await adminPool.query<{ id: string }>(
    `insert into app.commodities (category_id,code,name)
     values ($1,$2,'Integration test commodity') returning id`,
    [category.rows[0]!.id, `TEST-${fixtureId}`],
  );
  const commodityId = commodity.rows[0]!.id;
  const state = `Test${randomUUID().slice(0, 8)}`;
  await adminPool.query(
    `insert into app.market_commodity_mappings
       (commodity_id,source_commodity,state,source_variety,source_market,source_grade,reviewed_by)
     values ($1,'Wheat',$2,'Grade A','Test Mandi','FAQ','integration-test')`,
    [commodityId, state],
  );
  const server = express().use(references).listen(0);
  try {
    config.DATA_GOV_IN_API_KEY = 'test-key';
    config.AGMARKNET_RESOURCE_ID = randomUUID();
    const today = new Date(Date.now() + 330 * 60_000)
      .toISOString()
      .slice(0, 10);
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              records: [
                {
                  state,
                  district: 'Test',
                  market: 'Test Mandi',
                  commodity: 'Wheat',
                  variety: 'Other',
                  grade: 'FAQ',
                  arrival_date: today,
                  min_price: '1000',
                  modal_price: '1100',
                  max_price: '1200',
                },
                {
                  state,
                  district: 'Test',
                  market: 'Other Mandi',
                  commodity: 'Wheat',
                  variety: 'Grade A',
                  grade: 'FAQ',
                  arrival_date: today,
                  min_price: '1000',
                  modal_price: '1100',
                  max_price: '1200',
                },
                {
                  state,
                  district: 'Test',
                  market: 'Test Mandi',
                  commodity: 'Wheat',
                  variety: 'Grade A',
                  grade: 'Other',
                  arrival_date: today,
                  min_price: '1000',
                  modal_price: '1100',
                  max_price: '1200',
                },
                {
                  state,
                  district: 'Test',
                  market: 'Test Mandi',
                  commodity: 'Wheat',
                  variety: 'Grade A',
                  grade: 'FAQ',
                  arrival_date: today,
                  min_price: '2000',
                  modal_price: '2300',
                  max_price: '2500',
                },
              ],
            }),
            { status: 200 },
          ),
      ),
    );
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const response = await nativeFetch(
      `http://127.0.0.1:${address.port}/reference/market-prices/mapped?commodityId=${commodityId}&state=${state}&unitCode=KG`,
    );
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result).toMatchObject({
      status: 'AVAILABLE',
      sourceMode: 'LIVE',
      mapping: {
        sourceCommodity: 'Wheat',
        sourceVariety: 'Grade A',
        sourceMarket: 'Test Mandi',
        sourceGrade: 'FAQ',
        unitCode: 'KG',
      },
    });
    expect(result.data).toHaveLength(1);
    expect(result.data[0]).toMatchObject({
      variety: 'Grade A',
      grade: 'FAQ',
      minPriceMinorPerUnit: 2000,
      modalPriceMinorPerUnit: 2300,
      maxPriceMinorPerUnit: 2500,
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await adminPool.query(
      'delete from app.market_commodity_mappings where commodity_id=$1 and state=$2',
      [commodityId, state],
    );
    await adminPool.query('delete from app.commodities where id=$1', [
      commodityId,
    ]);
    await adminPool.query('delete from app.commodity_categories where id=$1', [
      category.rows[0]!.id,
    ]);
  }
});
