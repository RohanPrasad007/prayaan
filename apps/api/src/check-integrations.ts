import { workerJobNames, isWorkerSchedule } from './worker-schedule-names.js';
import { migrationLedger } from './migration-ledger.js';
import { readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@upstash/qstash';
import { config } from './config.js';
import { adminPool, authPool, pool } from './db.js';
import { probeQstashEndpoint, qstashTickUrl } from './qstash-worker.js';
import { workerHeartbeatAlert } from './worker-heartbeat.js';

type State = 'ready' | 'pending';
const state = (value: boolean): State => (value ? 'ready' : 'pending');

async function main(): Promise<void> {
  const migrationDir = resolve(
    dirname(fileURLToPath(import.meta.url)),
    '../../../infra/database/migrations',
  );
  const localMigration =
    readdirSync(migrationDir)
      .filter((name) => /^\d{14}_.+\.sql$/.test(name))
      .sort()
      .at(-1) ?? null;
  const [database, extensions, pin, cron, market] = await Promise.all([
    adminPool.query<{ filename: string }>(
      `select filename from ${await migrationLedger(adminPool)} order by version desc limit 1`,
    ),
    adminPool.query<{ extname: string }>(
      "select extname from pg_extension where extname in ('postgis','pg_trgm','pg_cron','pg_net','supabase_vault')",
    ),
    adminPool.query<{ source_date: string }>(
      'select source_date::text from app.pin_directory order by source_date desc limit 1',
    ),
    adminPool.query<{ cron_table: string | null; vault_table: string | null }>(
      "select to_regclass('cron.job')::text as cron_table,to_regclass('vault.secrets')::text as vault_table",
    ),
    adminPool.query<{
      watched: number;
      snapshots: number;
      failed: number;
      mappings: number;
    }>(
      `select (select count(*)::int from app.market_reference_watches) as watched,
         (select count(*)::int from app.market_reference_snapshots) as snapshots,
         (select count(*)::int from app.market_reference_watches where last_error_code is not null) as failed,
         (select count(*)::int from app.market_commodity_mappings) as mappings`,
    ),
  ]);
  const heartbeat = await adminPool.query<{ last_completed_at: Date | null }>(
    'select last_completed_at from app.worker_heartbeat where singleton',
  );
  const enabled = new Set(extensions.rows.map((row) => row.extname));
  let workerScheduled = false;
  let cronScheduleCount = 0;
  if (cron.rows[0]?.cron_table) {
    const job = await adminPool.query(
      'select jobname from cron.job where jobname=any($1::text[]) and active',
      [workerJobNames],
    );
    cronScheduleCount = job.rowCount ?? 0;
    workerScheduled = cronScheduleCount === 1;
  }
  let qstashSchedule: 'not_checked' | 'ready' | 'pending' | 'unavailable' =
    'not_checked';
  let qstashActive = false;
  const qstashDestination = qstashTickUrl();
  const qstashEndpoint =
    config.QSTASH_CURRENT_SIGNING_KEY && config.QSTASH_NEXT_SIGNING_KEY
      ? await probeQstashEndpoint()
      : 'not_checked';
  if (config.QSTASH_TOKEN && qstashDestination) {
    try {
      const schedules = (
        await new Client({
          token: config.QSTASH_TOKEN,
          baseUrl: config.QSTASH_URL,
          enableTelemetry: false,
        }).schedules.list()
      ).filter((schedule) => isWorkerSchedule(schedule, qstashDestination));
      qstashActive = schedules.some((schedule) => !schedule.isPaused);
      qstashSchedule =
        schedules.length === 1 &&
        schedules[0]?.destination === qstashDestination &&
        schedules[0].cron === '*/5 * * * *' &&
        schedules[0].method === 'POST' &&
        !schedules[0].isPaused
          ? 'ready'
          : 'pending';
    } catch {
      qstashSchedule = 'unavailable';
    }
  }
  const heartbeatAlert = workerHeartbeatAlert(
    heartbeat.rows[0]?.last_completed_at ?? null,
    workerScheduled || qstashActive || Boolean(config.WORKER_PUBLIC_URL),
  );
  const report = {
    database: {
      status: state(database.rows[0]?.filename === localMigration),
      latestApplied: database.rows[0]?.filename ?? null,
      latestLocal: localMigration,
    },
    postgres: {
      postgis: state(enabled.has('postgis')),
      trigram: state(enabled.has('pg_trgm')),
    },
    worker: {
      completionStatus: heartbeatAlert
        ? 'unavailable'
        : heartbeat.rows[0]?.last_completed_at
          ? 'recent'
          : 'not_started',
      lastCompletedAt: heartbeat.rows[0]?.last_completed_at ?? null,
      alert: heartbeatAlert,
      cronAvailable: state(Boolean(cron.rows[0]?.cron_table)),
      vaultAvailable: state(Boolean(cron.rows[0]?.vault_table)),
      supabaseCronScheduled: state(workerScheduled),
      cronSetupConfigured: state(
        Boolean(config.WORKER_PUBLIC_URL && config.CRON_SECRET),
      ),
      qstashSetupConfigured: state(
        Boolean(
          config.WORKER_PUBLIC_URL &&
          config.QSTASH_TOKEN &&
          config.QSTASH_CURRENT_SIGNING_KEY &&
          config.QSTASH_NEXT_SIGNING_KEY,
        ),
      ),
      qstashEndpoint,
      qstashSchedule,
      schedulerConflict:
        cronScheduleCount > 1 || (cronScheduleCount > 0 && qstashActive),
    },
    providers: {
      emailOtp: state(config.EMAIL_OTP_MODE === 'smtp'),
      turnstile: state(
        config.TURNSTILE_MODE === 'enforce' &&
          Boolean(config.TURNSTILE_SITE_KEY && config.TURNSTILE_SECRET_KEY),
      ),
      turnstileCredentials: state(
        Boolean(config.TURNSTILE_SITE_KEY && config.TURNSTILE_SECRET_KEY),
      ),
      routing: state(Boolean(config.GEOAPIFY_API_KEY || config.ORS_API_KEY)),
      marketReference: state(
        Boolean(config.DATA_GOV_IN_API_KEY && config.AGMARKNET_RESOURCE_ID),
      ),
      expoPush: state(config.EXPO_PUSH_ENABLED === 'true'),
      sentry: state(Boolean(config.SENTRY_DSN)),
      upstashRedis: state(
        Boolean(
          config.UPSTASH_REDIS_REST_URL && config.UPSTASH_REDIS_REST_TOKEN,
        ),
      ),
      posthog: state(Boolean(config.POSTHOG_PROJECT_KEY)),
      realtime: state(
        Boolean(
          config.SUPABASE_JWT_SECRET &&
          config.SUPABASE_JWT_SECRET.length >= 32 &&
          config.SUPABASE_PUBLISHABLE_KEY &&
          config.SUPABASE_URL &&
          config.SUPABASE_SERVICE_ROLE_KEY,
        ),
      ),
      realtimeCredentials: state(
        Boolean(
          config.SUPABASE_JWT_SECRET &&
          config.SUPABASE_JWT_SECRET.length >= 32 &&
          config.SUPABASE_PUBLISHABLE_KEY &&
          config.SUPABASE_URL &&
          config.SUPABASE_SERVICE_ROLE_KEY,
        ),
      ),
      storage: state(
        Boolean(config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY),
      ),
    },
    pinDirectory: {
      status: state(Boolean(pin.rows[0])),
      latestSourceDate: pin.rows[0]?.source_date ?? null,
    },
    marketSnapshots: {
      watchedQueries: market.rows[0]?.watched ?? 0,
      observations: market.rows[0]?.snapshots ?? 0,
      failedRefreshes: market.rows[0]?.failed ?? 0,
      reviewedMappings: market.rows[0]?.mappings ?? 0,
    },
    note: 'Ready means configured or present, not verified with a live provider request or device.',
  };
  console.log(JSON.stringify(report, null, 2));
  if (heartbeatAlert || report.worker.schedulerConflict) process.exitCode = 1;
}

main()
  .catch((error: unknown) => {
    console.error(
      JSON.stringify({
        status: 'unavailable',
        errorType: error instanceof Error ? error.name : 'UnknownError',
      }),
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
  });
