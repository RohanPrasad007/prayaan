import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import references from './routes/references.js';
import { errorHandler } from './http.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('serves all workbook reference rows without invented numeric fit capacity', async () => {
  const counts = await adminPool.query(
    `select (select count(*)::int from app.vehicle_categories) as categories,
      (select count(*)::int from app.vehicle_models where catalog_row is not null) as models,
      (select count(*)::int from app.vehicle_models where catalog_row is not null
        and source='UNVERIFIED' and payload_kg is null and volume_m3 is null) as cautious_models`,
  );
  expect(counts.rows[0]).toMatchObject({
    categories: 8,
    models: 85,
    cautious_models: 85,
  });
  const app = express();
  app.use((_request, _response, next) => actorContext.run(randomUUID(), next));
  app.use(references, errorHandler);
  const server = app.listen(0);
  try {
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const root = `http://127.0.0.1:${address.port}`;
    const categories = await fetch(`${root}/reference/vehicle-categories`);
    expect(categories.status).toBe(200);
    expect((await categories.json()).data).toHaveLength(8);
    const models = await fetch(`${root}/reference/vehicle-models`);
    expect(models.status).toBe(200);
    const rows = (await models.json()).data;
    expect(rows).toHaveLength(85);
    expect(
      rows.find((row: { catalog_row: number }) => row.catalog_row === 4),
    ).toMatchObject({
      category_code: 'MICRO_LAST_MILE',
      fuel_options: ['ELECTRIC'],
      body_type_options: ['TWO_WHEELER'],
      payload_kg: null,
      source: 'UNVERIFIED',
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
