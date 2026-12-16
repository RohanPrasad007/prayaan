import { workerJobNames, isWorkerSchedule } from './worker-schedule-names.js';
import { adminPool } from './db.js';
import { Client } from '@upstash/qstash';
import { config } from './config.js';

const endpoint = process.env.WORKER_PUBLIC_URL;
const secret = process.env.CRON_SECRET;
const bypass = process.env.VT_API_BYPASS_SECRET?.trim();
if (
  !endpoint ||
  !/^https:\/\//.test(endpoint) ||
  !secret ||
  secret.length < 16
) {
  throw new Error(
    'WORKER_PUBLIC_URL (HTTPS API origin) and CRON_SECRET (16+ chars) are required',
  );
}
const url = `${endpoint.replace(/\/$/, '')}/internal/worker/tick`;
const database = await adminPool.connect();
try {
  if (config.QSTASH_TOKEN) {
    const schedules = await new Client({
      token: config.QSTASH_TOKEN,
      enableTelemetry: false,
    }).schedules.list();
    if (
      schedules.some(
        (schedule) =>
          !schedule.isPaused &&
          isWorkerSchedule(
            schedule,
            `${endpoint.replace(/\/$/, '')}/internal/qstash/worker/tick`,
          ),
      )
    ) {
      throw new Error(
        'QStash worker schedule is active; use only one scheduler',
      );
    }
  }
  await database.query('begin');
  await database.query(
    "select pg_advisory_xact_lock(hashtextextended('prayaan:worker-scheduler',0))",
  );
  await database.query('create extension if not exists pg_net');
  await database.query('create extension if not exists pg_cron');
  if (
    !(await database.query("select to_regclass('vault.secrets') as name"))
      .rows[0]?.name
  ) {
    throw new Error(
      'Supabase Vault is unavailable; enable Vault before scheduling the worker',
    );
  }
  const secrets = [
    ['prayaan_worker_url', url],
    ['prayaan_worker_secret', secret],
  ];
  if (bypass) secrets.push(['prayaan_worker_bypass', bypass]);
  for (const [name, value] of secrets) {
    const existing = await database.query(
      'select id from vault.secrets where name=$1',
      [name],
    );
    if (existing.rows[0])
      await database.query('select vault.update_secret($1::uuid,$2)', [
        existing.rows[0].id,
        value,
      ]);
    else
      await database.query('select vault.create_secret($1,$2)', [value, name]);
  }
  // Only secret *names* appear in cron.job. Decrypted values are read at run time.
  const command = `select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name='prayaan_worker_url'),
    headers := jsonb_build_object('Authorization','Bearer ' ||
      (select decrypted_secret from vault.decrypted_secrets where name='prayaan_worker_secret')${
        bypass
          ? ", 'x-vercel-protection-bypass', (select decrypted_secret from vault.decrypted_secrets where name='prayaan_worker_bypass')"
          : ''
      }),
    timeout_milliseconds := 30000)`;
  const old = await database.query(
    'select jobid from cron.job where jobname=any($1::text[])',
    [workerJobNames],
  );
  for (const job of old.rows)
    await database.query('select cron.unschedule($1::bigint)', [job.jobid]);
  await database.query(
    "select cron.schedule('prayaan-worker','*/2 * * * *',$1)",
    [command],
  );
  await database.query('commit');
  console.info('Scheduled prayaan-worker every two minutes via Supabase Cron');
} catch (error) {
  await database.query('rollback').catch(() => undefined);
  throw error;
} finally {
  database.release();
  await adminPool.end();
}
