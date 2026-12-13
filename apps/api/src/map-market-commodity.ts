import { config } from './config.js';
import { z } from 'zod';
import { adminPool, adminTransaction, authPool, pool } from './db.js';

const uuid = z.uuid();
const sourceName = z.string().trim().min(2).max(80);

async function main(): Promise<void> {
  const [
    commodityIdRaw,
    sourceCommodityRaw,
    stateRaw,
    reviewerRaw,
    varietyRaw,
    marketRaw,
    gradeRaw,
  ] = process.argv.slice(2);
  const commodityId = uuid.safeParse(commodityIdRaw);
  const sourceCommodity = sourceName.safeParse(sourceCommodityRaw);
  const state = z
    .string()
    .trim()
    .max(80)
    .safeParse(stateRaw ?? '');
  const reviewer = z.string().trim().min(2).max(120).safeParse(reviewerRaw);
  const variety = !varietyRaw
    ? null
    : z.string().trim().min(1).max(80).parse(varietyRaw);
  const market = !marketRaw
    ? null
    : z.string().trim().min(1).max(120).parse(marketRaw);
  const grade = !gradeRaw
    ? null
    : z.string().trim().min(1).max(80).parse(gradeRaw);
  if (
    !commodityId.success ||
    !sourceCommodity.success ||
    !state.success ||
    !reviewer.success
  ) {
    throw new Error(
      'Usage: npm run market:map --workspace=@vt/api -- <commodity UUID> <exact AGMARKNET commodity> <exact state or empty string> <reviewer> [exact variety] [exact market] [exact grade]',
    );
  }
  await adminTransaction(async (client) => {
    const commodity = await client.query(
      'select 1 from app.commodities where id=$1 and active',
      [commodityId.data],
    );
    if (!commodity.rowCount)
      throw new Error(`Active ${config.APP_NAME} commodity not found`);
    await client.query(
      `insert into app.market_reference_watches (commodity,state) values ($1,$2)
       on conflict do nothing`,
      [sourceCommodity.data, state.data],
    );
    await client.query(
      `update app.market_reference_watches set next_refresh_at=now()
       where lower(commodity)=lower($1) and lower(state)=lower($2)`,
      [sourceCommodity.data, state.data],
    );
    await client.query(
      `insert into app.market_commodity_mappings
         (commodity_id,source_commodity,state,source_variety,source_market,source_grade,reviewed_by)
       values ($1,$2,$3,$4,$5,$6,$7)
       on conflict (commodity_id,lower(state)) do update set
         source_commodity=excluded.source_commodity,source_variety=excluded.source_variety,
         source_market=excluded.source_market,source_grade=excluded.source_grade,
         reviewed_by=excluded.reviewed_by,reviewed_at=now()`,
      [
        commodityId.data,
        sourceCommodity.data,
        state.data,
        variety,
        market,
        grade,
        reviewer.data,
      ],
    );
  });
  console.info(
    'Reviewed market mapping saved; the first source observation will arrive after a successful refresh.',
  );
}

main()
  .catch((error: unknown) => {
    console.error(
      error instanceof Error ? error.message : 'Market mapping failed',
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
  });
