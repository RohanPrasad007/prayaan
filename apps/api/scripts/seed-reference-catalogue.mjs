import { migrationLedger, migrationLockKeys } from '../src/migration-ledger.ts';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync, realpathSync } from 'node:fs';
import { resolve, relative, isAbsolute, sep } from 'node:path';
import { config as loadEnv } from 'dotenv';
import pg from 'pg';
import { checkDatabaseTarget } from '../../../scripts/check-db-target.mjs';

loadEnv({ path: resolve(import.meta.dirname, '../.env'), quiet: true });
const args = process.argv.slice(2);
const apply = args.includes('--apply');
const backupArg = args.indexOf('--backup-dir');
if (
  args.some(
    (a, i) => a !== '--apply' && a !== '--backup-dir' && i !== backupArg + 1,
  )
)
  throw new Error(
    'Usage: npm run seed:catalogue -- [--apply] --backup-dir <private-directory>',
  );
if (
  backupArg < 0 ||
  !args[backupArg + 1] ||
  args[backupArg + 1].startsWith('--')
)
  throw new Error('Provide --backup-dir for the snapshot and dry-run report.');
console.log(checkDatabaseTarget(process.env));
const dir = resolve(args[backupArg + 1]);
const root = resolve(import.meta.dirname, '../../..');
const inside = (base, target) => {
  const path = relative(base, target);
  return (
    path === '' ||
    (path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path))
  );
};
if (inside(root, dir))
  throw new Error('Private backups must be outside the repository.');
mkdirSync(dir, { recursive: true, mode: 0o700 });
if (inside(realpathSync(root), realpathSync(dir)))
  throw new Error('Private backups must be outside the repository.');
const filename = '20261208015000_canonical_goods_taxonomy.sql';
const sql = readFileSync(
  resolve(import.meta.dirname, '../../../infra/database/migrations', filename),
  'utf8',
);
const hash = createHash('sha256').update(sql).digest('hex');
const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 1,
  connectionTimeoutMillis: 10000,
});
let client;
try {
  client = await db.connect();
  await client.query('begin');
  await client.query("set local lock_timeout='10s'");
  for (const key of migrationLockKeys)
    await client.query('select pg_advisory_xact_lock(hashtextextended($1,0))', [
      key,
    ]);
  const ledger = await migrationLedger(client);
  const version = filename.split('_')[0];
  const recorded = (
    await client.query(`select checksum from ${ledger} where version=$1`, [
      version,
    ])
  ).rows[0];
  if (recorded && recorded.checksum !== hash)
    throw new Error('Recorded migration checksum differs; refusing to apply.');
  // Lock before capturing the backup, including every referencing table.
  const refs = (
    await client.query(`select distinct conrelid::regclass::text as tbl from pg_constraint
    where contype='f' and confrelid in ('app.commodities'::regclass,'app.commodity_categories'::regclass)`)
  ).rows;
  const tables = [
    ...new Set([
      'app.commodity_categories',
      'app.commodities',
      ...refs.map((r) => r.tbl),
    ]),
  ].sort();
  // Identifiers come exclusively from PostgreSQL's regclass representation.
  for (const table of tables)
    await client.query(`lock table ${table} in share row exclusive mode`);
  const snapshot = {};
  for (const table of tables)
    snapshot[table] = (
      await client.query(`select * from ${table} order by id`)
    ).rows;
  const tag = new Date().toISOString().replaceAll(':', '-');
  const backup = resolve(dir, `${tag}-before.json`);
  writeFileSync(
    backup,
    JSON.stringify({ filename, hash, tables: snapshot }, null, 2),
    { mode: 0o600, flag: 'wx' },
  );
  await client.query(sql);
  // Verify business row preservation, allowing only the approved taxonomy ID replacements.
  for (const table of tables.filter(
    (t) => !['app.commodities', 'app.commodity_categories'].includes(t),
  )) {
    const after = (await client.query(`select * from ${table} order by id`))
      .rows;
    const strip = (rows) =>
      rows.map(
        ({ commodity_id: _commodity, category_id: _category, ...row }) => row,
      );
    if (JSON.stringify(strip(after)) !== JSON.stringify(strip(snapshot[table])))
      throw new Error(`Business data preservation check failed for ${table}`);
  }
  const report = {
    mode: apply ? 'apply' : 'dry-run-rollback',
    filename,
    hash,
    backup,
    categories: (
      await client.query(
        'select count(*)::int as total,count(*) filter(where active)::int as active from app.commodity_categories',
      )
    ).rows[0],
    commodities: (
      await client.query(
        'select count(*)::int as total,count(*) filter(where active)::int as active from app.commodities',
      )
    ).rows[0],
    categoryMap: (
      await client.query(
        'select * from taxonomy_category_map where old_id<>new_id',
      )
    ).rows,
    commodityMap: (
      await client.query(
        'select * from taxonomy_commodity_map where old_id<>new_id',
      )
    ).rows,
    businessRecordsPreserved: true,
  };
  writeFileSync(
    resolve(dir, `${tag}-report.json`),
    JSON.stringify(report, null, 2),
    { mode: 0o600, flag: 'wx' },
  );
  if (apply && !recorded)
    await client.query(
      `insert into ${ledger}(version,filename,checksum,source) values($1,$2,$3,'APPLIED')`,
      [version, filename, hash],
    );
  await client.query(apply ? 'commit' : 'rollback');
  console.log(
    JSON.stringify({
      mode: report.mode,
      categories: report.categories,
      commodities: report.commodities,
      remappedCategories: report.categoryMap.length,
      remappedCommodities: report.commodityMap.length,
      businessRecordsPreserved: true,
      backupDirectory: dir,
    }),
  );
} catch (error) {
  if (client) await client.query('rollback');
  // Do not log connection URLs or business row contents.
  console.error(
    error instanceof Error ? error.message : 'Taxonomy reconciliation failed',
  );
  process.exitCode = 1;
} finally {
  client?.release();
  await db.end();
}
