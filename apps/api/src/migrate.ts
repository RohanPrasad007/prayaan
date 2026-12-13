import {
  assertMigrationConnection,
  migrationLedger,
  migrationLockKeys,
} from './migration-ledger.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config();
dotenv.config({ path: path.resolve(currentDir, '../.env') });
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';
import { inspectMigrationHistory } from './migration-history.js';
import { reviewedSourceChecksums } from './migration-source-lineage.js';
import {
  verifyReviewedExternal,
  matchesReviewedGap,
} from './migration-reviewed-recovery.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required for migrations');
const directory = fileURLToPath(
  new URL('../../../infra/database/migrations/', import.meta.url),
);
const mode = process.argv[2] ?? 'apply';
if (!['apply', 'status', 'adopt-existing', 'reconcile-reviewed'].includes(mode))
  throw new Error(
    'Use migrate [apply|status|adopt-existing|reconcile-reviewed]',
  );

const markers: Record<string, string> = {
  '20261030000000':
    'select to_regclass(\'better_auth."user"\') is not null as present',
  '20261030000100':
    "select to_regclass('app.product_lots') is not null as present",
  '20261030000200':
    "select to_regclass('app.order_payment_adjustments') is not null as present",
  '20261030000300':
    "select exists (select 1 from pg_constraint where conname='driver_assignments_status_check' and pg_get_constraintdef(oid) like '%REPLACED%') as present",
  '20261030000400':
    "select exists (select 1 from information_schema.columns where table_schema='app' and table_name='idempotency_records' and column_name='response_body') as present",
  '20261030000500': "select to_regclass('app.carts') is not null as present",
  '20261030000600':
    "select to_regclass('app.vehicle_models') is not null as present",
  '20261030000700':
    "select to_regclass('app.stock_ledger') is not null as present",
  '20261030000800':
    "select to_regclass('app.incident_updates') is not null as present",
  '20261030000900':
    "select exists (select 1 from pg_class where oid='app.profiles'::regclass and relrowsecurity) as present",
  '20261030001000':
    "select exists (select 1 from pg_roles where rolname='vt_api' and not rolbypassrls) as present",
  '20261031001100':
    "select not has_schema_privilege('vt_api','better_auth','USAGE') as present",
  '20261031001200':
    "select exists (select 1 from pg_policies where schemaname='app' and tablename='profiles' and policyname='profiles_actor') as present",
  '20261031001300':
    "select exists (select 1 from pg_policies where schemaname='app' and tablename='business_memberships' and policyname='memberships_self_read') as present",
  '20261031001400':
    "select exists (select 1 from pg_policies where schemaname='app' and tablename='businesses' and policyname='businesses_read') as present",
  '20261031001500':
    "select to_regclass('app.integration_jobs') is not null as present",
  '20261031001600':
    "select exists (select 1 from pg_policies where schemaname='app' and tablename='orders' and policyname='orders_read') as present",
  '20261031001700':
    "select exists (select 1 from pg_policies where schemaname='app' and tablename='orders' and policyname='orders_read' and qual like '%order_items%') as present",
  '20261031001800':
    "select exists (select 1 from pg_policies where schemaname='app' and tablename='driver_assignments' and policyname='driver_assignments_read' and qual like '%actor_trip_participant%') as present",
  '20261031001900':
    "select exists (select 1 from pg_policies where schemaname='app' and tablename='driver_activation_codes' and policyname='activation_codes_read') as present",
  '20261031002000':
    "select exists (select 1 from pg_policies where schemaname='app' and tablename='onboarding_phones' and policyname='onboarding_phones_write') as present",
  '20261031002100':
    "select to_regclass('app.rfq_bids') is not null and exists (select 1 from pg_policies where schemaname='app' and tablename='rfq_bids' and policyname='rfq_bids_read') as present",
  '20261031002200':
    "select exists (select 1 from pg_trigger where tgname='rfq_bid_runtime_update_guard' and not tgisinternal) as present",
  '20261031002300':
    "select to_regclass('app.offers') is not null and to_regclass('app.offer_versions') is not null as present",
  '20261031002400':
    "select exists (select 1 from information_schema.columns where table_schema='app' and table_name='rfq_items' and column_name='lot_id') and exists (select 1 from pg_indexes where schemaname='app' and indexname='orders_rfq_unique') as present",
  '20261031002500':
    "select exists (select 1 from pg_trigger where tgname='offer_runtime_update_guard' and not tgisinternal) and exists (select 1 from pg_indexes where schemaname='app' and indexname='orders_offer_unique') as present",
  '20261031002600':
    "select exists (select 1 from pg_trigger where tgname='load_event_resolution_guard' and not tgisinternal) as present",
  '20261031002700':
    "select exists (select 1 from information_schema.columns where table_schema='app' and table_name='drivers' and column_name='duty_status') and exists (select 1 from pg_constraint where conname='drivers_standing_vehicle_same_owner') as present",
  '20261101002800':
    "select to_regclass('app.onboarding_emails') is not null and exists (select 1 from information_schema.columns where table_schema='app' and table_name='drivers' and column_name='email') as present",
  '20261101002900':
    "select to_regclass('app.action_confirmations') is not null and exists (select 1 from pg_policies where schemaname='app' and tablename='action_confirmations' and policyname='action_confirmations_write') as present",
  '20261101003000':
    "select exists (select 1 from information_schema.columns where table_schema='app' and table_name='offer_responses' and column_name='version_number') as present",
  '20261101003100':
    "select exists (select 1 from app.units where code='QUINTAL') and exists (select 1 from pg_policies where schemaname='app' and tablename='offers' and policyname='offers_create') as present",
  '20261101003200':
    "select exists (select 1 from pg_policies where schemaname='app' and tablename='offer_items' and policyname='offer_items_create' and with_check like '%OPEN%') as present",
  '20261101003300':
    "select to_regclass('app.driver_kyc_assets') is not null and to_regclass('app.delivery_handoff_codes') is not null and to_regclass('app.demo_eway_bills') is not null as present",
  '20261101003400':
    "select exists (select 1 from pg_policies where schemaname='app' and tablename='vehicles' and policyname='vehicles_read' and qual like '%owner_business_id%') as present",
  '20261101003500':
    "select exists (select 1 from information_schema.columns where table_schema='app' and table_name='vehicles' and column_name='archived_at') and exists (select 1 from information_schema.columns where table_schema='app' and table_name='transport_requests' and column_name='rejection_reason') as present",
  '20261101003600':
    "select exists (select 1 from pg_constraint where conname='vehicles_status_check' and pg_get_constraintdef(oid) like '%MAINTENANCE%') as present",
  '20261101003700':
    "select exists (select 1 from pg_constraint where conname='transport_requests_status_check' and pg_get_constraintdef(oid) like '%REJECTED%') as present",
  '20261101003800':
    "select exists (select 1 from pg_policies where schemaname='app' and tablename='offer_items' and policyname='offer_items_create' and with_check like '%seller_business_id%') as present",
  '20261101003900':
    "select to_regclass('app.driver_location_pings') is not null and exists (select 1 from pg_policies where schemaname='app' and tablename='driver_location_pings' and policyname='driver_location_read') as present",
  '20261101004000':
    "select exists (select 1 from information_schema.columns where table_schema='app' and table_name='freight_estimates' and column_name='superseded_at') and exists (select 1 from pg_indexes where schemaname='app' and indexname='one_pending_freight_revision') as present",
  '20261101004100':
    "select exists (select 1 from information_schema.columns where table_schema='app' and table_name='vehicles' and column_name='refrigerated') and exists (select 1 from information_schema.columns where table_schema='app' and table_name='consignments' and column_name='required_body_type') as present",
  '20261101004200':
    "select to_regclass('app.trip_exceptions') is not null and exists (select 1 from pg_policies where schemaname='app' and tablename='trip_exceptions' and policyname='trip_exceptions_resolve') as present",
  '20261101004300':
    "select to_regclass('app.load_event_items') is not null and exists (select 1 from pg_policies where schemaname='app' and tablename='load_event_items' and policyname='load_event_items_create') as present",
  '20261101004400':
    "select exists (select 1 from pg_policies where schemaname='app' and tablename='order_items' and policyname='order_items_driver_read') as present",
  '20261101004500':
    "select to_regclass('app.trip_change_approvals') is not null as present",
  '20261101004600':
    "select to_regprocedure('app.trip_approval_parties(uuid)') is not null as present",
  '20261101004700':
    "select exists (select 1 from information_schema.columns where table_schema='app' and table_name='trip_change_approvals' and column_name='rejected_at') as present",
};

const names = (await readdir(directory))
  .filter((name) => /^\d{14}_.+\.sql$/.test(name))
  .sort();
const files = await Promise.all(
  names.map(async (name) => {
    const sql = await readFile(join(directory, name), 'utf8');
    const hash = (value: string) =>
      createHash('sha256').update(value).digest('hex');
    const normalized = sql.replace(/\r\n/g, '\n');
    return {
      name,
      version: name.slice(0, 14),
      sql,
      checksum: hash(sql),
      compatibleChecksums: new Set([
        ...reviewedSourceChecksums(name, sql),
        hash(sql),
        hash(normalized),
        hash(normalized.replace(/\n/g, '\r\n')),
      ]),
    };
  }),
);
if (new Set(files.map((file) => file.version)).size !== files.length)
  throw new Error('Duplicate migration version');

assertMigrationConnection(url, mode);
const client = new pg.Client({ connectionString: url });
await client.connect();
const heldLocks: string[] = [];
let ledgerTable: Awaited<ReturnType<typeof migrationLedger>>;
try {
  if (mode !== 'status') {
    for (const key of migrationLockKeys) {
      await client.query('select pg_advisory_lock(hashtextextended($1,0))', [
        key,
      ]);
      heldLocks.push(key);
    }
  }
  ledgerTable = await migrationLedger(client);
  const exists = await client.query('select to_regclass($1)::text as name', [
    ledgerTable,
  ]);
  if (!exists.rows[0].name && mode === 'status') {
    console.log(
      'No VT migration history. Use adopt-existing only after checking this database.',
    );
    process.exitCode = 1;
  } else {
    if (!exists.rows[0].name) {
      await client.query('create schema if not exists vt_meta');
      await client.query(`create table vt_meta.schema_migrations (
        version text primary key, filename text not null, checksum text not null,
        source text not null check (source in ('APPLIED','ADOPTED')),
        applied_at timestamptz not null default now())`);
      await client.query(
        'revoke all on schema vt_meta from public,anon,authenticated,service_role',
      );
    }
    const history = await client.query(
      `select version,filename,checksum,source from ${ledgerTable} order by version`,
    );
    const applied = new Map(
      history.rows.map((row) => [row.version as string, row]),
    );
    const recovered = files.some((file) => file.version === '20261211016700')
      ? []
      : await verifyReviewedExternal(client, history.rows, url);
    if (recovered.length)
      console.log(
        `REVIEWED_EXTERNAL_SOURCE_UNAVAILABLE ${recovered[0]!.filename}: original checksum retained, column/FK verified, never replayed`,
      );
    if (mode === 'reconcile-reviewed' && recovered.length !== 1)
      throw new Error(
        'No matching reviewed external history for this database',
      );
    const diagnosis = inspectMigrationHistory(files, history.rows, recovered);
    const blockingIssues = diagnosis.issues.filter(
      (issue) =>
        !(
          mode === 'reconcile-reviewed' &&
          matchesReviewedGap(
            issue,
            files.find((file) => file.version === issue.version),
          )
        ),
    );
    if (blockingIssues.length) {
      if (mode !== 'status')
        throw new Error(
          blockingIssues.map((issue) => issue.message).join('\n'),
        );
      console.error(
        JSON.stringify({ migrationStatus: 'BLOCKED', ...diagnosis }, null, 2),
      );
      process.exitCode = 1;
    }
    if (mode === 'adopt-existing') {
      if (history.rowCount)
        throw new Error(
          'Migration history already exists; use apply or status',
        );
      for (const file of files) {
        const marker = markers[file.version];
        if (!marker || !(await client.query(marker)).rows[0]?.present)
          throw new Error(`Cannot verify existing migration ${file.name}`);
      }
      await client.query('begin');
      try {
        for (const file of files)
          await client.query(
            `insert into ${ledgerTable} (version,filename,checksum,source) values ($1,$2,$3,'ADOPTED')`,
            [file.version, file.name, file.checksum],
          );
        await client.query('commit');
      } catch (error) {
        await client.query('rollback');
        throw error;
      }
      console.log(
        `Adopted ${files.length} verified existing migrations; no SQL was replayed.`,
      );
    } else {
      if (
        mode === 'apply' &&
        !history.rowCount &&
        (
          await client.query(
            "select to_regclass('app.product_lots') is not null as present",
          )
        ).rows[0].present
      ) {
        throw new Error(
          'Existing schema has no migration history. Run migrate adopt-existing after review.',
        );
      }
      for (const file of files) {
        if (applied.has(file.version)) {
          const invalid = diagnosis.issues.some(
            (issue) =>
              issue.version === file.version && issue.code !== 'HISTORY_GAP',
          );
          console.log(`${invalid ? 'INVALID' : 'OK'} ${file.name}`);
          continue;
        }
        if (
          mode === 'reconcile-reviewed' &&
          !diagnosis.issues.some(
            (issue) =>
              issue.version === file.version && matchesReviewedGap(issue, file),
          )
        )
          continue;
        if (mode === 'status') {
          console.log(`PENDING ${file.name}`);
          continue;
        }
        await client.query('begin');
        try {
          await client.query("set local lock_timeout='5s'");
          await client.query("set local statement_timeout='60s'");
          await client.query(file.sql);
          await client.query(
            `insert into ${ledgerTable} (version,filename,checksum,source) values ($1,$2,$3,'APPLIED')`,
            [file.version, file.name, file.checksum],
          );
          await client.query('commit');
          console.log(`APPLIED ${file.name}`);
        } catch (error) {
          await client.query('rollback');
          throw new Error(`Failed ${file.name}: ${String(error)}`);
        }
      }
    }
  }
} finally {
  try {
    for (const key of heldLocks.reverse())
      await client.query('select pg_advisory_unlock(hashtextextended($1,0))', [
        key,
      ]);
  } finally {
    await client.end();
  }
}
