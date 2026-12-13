import { adminPool, authPool, pool } from './db.js';

async function main(): Promise<void> {
  const commodity = process.argv[2]?.trim();
  const state = process.argv[3]?.trim() ?? '';
  if (
    !commodity ||
    commodity.length < 2 ||
    commodity.length > 80 ||
    state.length > 80
  ) {
    throw new Error(
      'Usage: npm run market:watch --workspace=@vt/api -- <exact commodity> [state]',
    );
  }
  await adminPool.query(
    `insert into app.market_reference_watches (commodity,state) values ($1,$2) on conflict do nothing`,
    [commodity, state],
  );
  const found = await adminPool.query<{ id: string }>(
    `update app.market_reference_watches set next_refresh_at=now()
     where lower(commodity)=lower($1) and lower(state)=lower($2) returning id`,
    [commodity, state],
  );
  console.info(
    `Watching exact AGMARKNET query ${commodity}${state ? ` / ${state}` : ''} (${found.rows[0]?.id})`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(
      error instanceof Error && error.message.startsWith('Usage:')
        ? error.message
        : `Market watch setup failed (${error instanceof Error ? error.name : 'UnknownError'})`,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
  });
