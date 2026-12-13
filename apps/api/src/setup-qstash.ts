import { workerJobNames, isWorkerSchedule } from './worker-schedule-names.js';
import { Client } from '@upstash/qstash';
import { config } from './config.js';
import { adminPool, authPool, pool } from './db.js';
import { probeQstashEndpoint, qstashTickUrl } from './qstash-worker.js';

async function main(): Promise<void> {
  const destination = qstashTickUrl();
  if (
    !destination ||
    !config.QSTASH_TOKEN ||
    !config.QSTASH_CURRENT_SIGNING_KEY ||
    !config.QSTASH_NEXT_SIGNING_KEY
  ) {
    throw new Error(
      'Set WORKER_PUBLIC_URL, QSTASH_TOKEN and both QStash signing keys first',
    );
  }
  const deployed = await probeQstashEndpoint();
  if (deployed !== 'ready') {
    throw new Error(
      deployed === 'missing'
        ? 'Deployed QStash worker endpoint is missing; deploy signing keys and API code first'
        : 'Deployed QStash worker endpoint could not be verified',
    );
  }
  const cronTable = await adminPool.query(
    "select to_regclass('cron.job')::text as name",
  );
  if (cronTable.rows[0]?.name) {
    const active = await adminPool.query(
      'select jobname from cron.job where jobname=any($1::text[]) and active',
      [workerJobNames],
    );
    if (active.rowCount)
      throw new Error('Supabase worker Cron is active; use only one scheduler');
  }
  const client = new Client({
    token: config.QSTASH_TOKEN,
    baseUrl: config.QSTASH_URL,
    enableTelemetry: false,
  });
  const schedules = (await client.schedules.list()).filter((schedule) =>
    isWorkerSchedule(schedule, destination),
  );
  if (schedules.length > 1)
    throw new Error(
      `Multiple ${config.APP_NAME} worker schedules exist; resolve them in QStash first`,
    );
  const result = await client.schedules.create({
    destination,
    scheduleId: schedules[0]?.scheduleId,
    cron: '*/5 * * * *',
    method: 'POST',
    body: '',
    retries: 2,
    label: workerJobNames[0],
    redact: { body: true, header: true },
  });
  console.info(
    `QStash worker schedule ready: ${result.scheduleId} (every five minutes)`,
  );
}

main()
  .catch((error: unknown) => {
    const safeMessages = new Set([
      'Set WORKER_PUBLIC_URL, QSTASH_TOKEN and both QStash signing keys first',
      'Supabase worker Cron is active; use only one scheduler',
      `Multiple ${config.APP_NAME} worker schedules exist; resolve them in QStash first`,
      'Deployed QStash worker endpoint is missing; deploy signing keys and API code first',
      'Deployed QStash worker endpoint could not be verified',
    ]);
    console.error(
      error instanceof Error && safeMessages.has(error.message)
        ? error.message
        : `QStash schedule setup failed (${error instanceof Error ? error.name : 'UnknownError'})`,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
  });
