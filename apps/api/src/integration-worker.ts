import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import { adminTransaction } from './db.js';
import {
  IntegrationAdapterError,
  resolveAdapter,
  type IntegrationAdapter,
  type IntegrationCommand,
  type IntegrationOutcome,
  type IntegrationMode,
} from './integrations.js';
import { reportUnexpected } from './observability.js';
import { contextualLogger } from './logging.js';

const environment = config.NODE_ENV === 'production' ? 'PRODUCTION' : 'LOCAL';
const MAX_ATTEMPTS = 5;
type ClaimedJob = IntegrationCommand & {
  attemptNumber: number;
  leaseId: string;
  enabled: boolean;
};

async function claim(targetJobId?: string): Promise<ClaimedJob | undefined> {
  return adminTransaction(async (client) => {
    const exhausted = await client.query<{ id: string }>(
      `update app.integration_jobs set job_status='UNAVAILABLE',locked_at=null,locked_by=null,
         last_error_code='LEASE_EXPIRED',updated_at=now(),completed_at=now()
       where job_status='RUNNING' and locked_at<now()-interval '5 minutes'
         and attempt_count >= $1 and provider_config_id in
           (select id from app.integration_provider_configs where environment=$2)
       returning id`,
      [MAX_ATTEMPTS, environment],
    );
    for (const row of exhausted.rows) {
      await client.query(
        `update app.integration_job_attempts set finished_at=now(),outcome='UNAVAILABLE',
           safe_error_code='LEASE_EXPIRED',duration_ms=greatest(0,extract(epoch from (now()-started_at))*1000)::integer
         where integration_job_id=$1 and finished_at is null`,
        [row.id],
      );
    }
    const result = await client.query<{
      id: string;
      request_correlation_id: string;
      idempotency_key: string | null;
      provider_code: string;
      integration_type: string;
      mode: IntegrationMode;
      attempt_count: number;
      enabled: boolean;
    }>(
      `select j.id,j.request_correlation_id,j.idempotency_key,j.attempt_count,
              c.provider_code,c.integration_type,c.mode,c.enabled
         from app.integration_jobs j join app.integration_provider_configs c on c.id=j.provider_config_id
        where c.environment=$1 and ($3::uuid is null or j.id=$3) and (
          (j.job_status in ('PENDING','RETRY_WAIT') and j.next_attempt_at<=now())
          or (j.job_status='RUNNING' and j.locked_at<now()-interval '5 minutes' and j.attempt_count<$2)
        ) order by j.created_at for update of j skip locked limit 1`,
      [environment, MAX_ATTEMPTS, targetJobId ?? null],
    );
    const row = result.rows[0];
    if (!row) return undefined;
    const leaseId = randomUUID();
    const attemptNumber = row.attempt_count + 1;
    await client.query(
      `update app.integration_jobs set job_status='RUNNING',attempt_count=$2,
         locked_at=now(),locked_by=$3,updated_at=now() where id=$1`,
      [row.id, attemptNumber, leaseId],
    );
    // A crashed worker leaves a visible unfinished attempt. A later claim
    // closes it before creating the next one.
    await client.query(
      `update app.integration_job_attempts set finished_at=now(),outcome='RETRYABLE_ERROR',
         safe_error_code='LEASE_EXPIRED',duration_ms=greatest(0,extract(epoch from (now()-started_at))*1000)::integer
       where integration_job_id=$1 and finished_at is null`,
      [row.id],
    );
    await client.query(
      `insert into app.integration_job_attempts (integration_job_id,attempt_number,started_at)
       values ($1,$2,now())`,
      [row.id, attemptNumber],
    );
    return {
      jobId: row.id,
      correlationId: row.request_correlation_id,
      idempotencyKey: row.idempotency_key,
      providerCode: row.provider_code,
      integrationType: row.integration_type,
      mode: row.mode,
      attemptNumber,
      leaseId,
      enabled: row.enabled,
    };
  });
}

function safeErrorCode(value: unknown): string {
  return typeof value === 'string' && /^[A-Z][A-Z0-9_]{0,63}$/.test(value)
    ? value
    : 'PROVIDER_ERROR';
}

export async function processIntegrationOne(
  targetJobId?: string,
  adapterResolver: (
    providerCode: string,
    integrationType: string,
  ) => IntegrationAdapter | undefined = resolveAdapter,
): Promise<boolean> {
  const job = await claim(targetJobId);
  if (!job) return false;
  const started = Date.now();
  let outcome: IntegrationOutcome;
  let retryable = false;
  try {
    const adapter =
      job.enabled && job.mode !== 'DISABLED'
        ? adapterResolver(job.providerCode, job.integrationType)
        : undefined;
    outcome = adapter
      ? await adapter.execute(job)
      : {
          status: 'UNAVAILABLE',
          sourceFreshness: 'UNAVAILABLE',
          safeReasonCode: job.enabled
            ? 'ADAPTER_UNAVAILABLE'
            : 'PROVIDER_DISABLED',
        };
  } catch (error) {
    // No provider error text or request body is persisted. A typed error and
    // idempotency key are both required before automatic replay is allowed.
    contextualLogger().error(
      {
        jobId: job.jobId,
        safeCode:
          error instanceof IntegrationAdapterError
            ? error.safeCode
            : 'PROVIDER_ERROR',
      },
      'Integration adapter failed',
    );
    reportUnexpected(error, {
      worker: 'integration',
      integrationType: job.integrationType,
      providerCode: job.providerCode,
      jobId: job.jobId,
    });
    outcome = {
      status: 'UNAVAILABLE',
      sourceFreshness: 'UNAVAILABLE',
      safeReasonCode:
        error instanceof IntegrationAdapterError
          ? error.safeCode
          : 'PROVIDER_ERROR',
    };
    retryable =
      error instanceof IntegrationAdapterError &&
      error.retryable &&
      !!job.idempotencyKey;
  }
  const errorCode =
    outcome.status === 'SUCCESS' ? null : safeErrorCode(outcome.safeReasonCode);
  const status =
    outcome.status === 'SUCCESS'
      ? job.mode === 'DEMO'
        ? 'DEMO'
        : 'SUCCEEDED'
      : retryable && job.attemptNumber < MAX_ATTEMPTS
        ? 'RETRY_WAIT'
        : outcome.status === 'REJECTED'
          ? 'FAILED'
          : 'UNAVAILABLE';
  const durationMs = Math.max(0, Date.now() - started);
  await adminTransaction(async (client) => {
    const updated = await client.query(
      `update app.integration_jobs set job_status=$3,locked_at=null,locked_by=null,
         last_error_code=$4,safe_result=$5,updated_at=now(),
         completed_at=case when $3='RETRY_WAIT' then null else now() end,
         next_attempt_at=case when $3='RETRY_WAIT' then now()+($6::integer * interval '1 second') else next_attempt_at end
       where id=$1 and locked_by=$2 and job_status='RUNNING'`,
      [
        job.jobId,
        job.leaseId,
        status,
        errorCode,
        JSON.stringify({
          providerCode: job.providerCode,
          integrationType: job.integrationType,
          mode: job.mode,
          status: outcome.status,
          sourceFreshness: outcome.sourceFreshness,
          correlationId: job.correlationId,
          providerReference: outcome.providerReference ?? null,
          safeReasonCode: errorCode,
          observedAt: new Date().toISOString(),
        }),
        Math.min(
          300,
          2 ** job.attemptNumber * 5 + Math.floor(Math.random() * 5),
        ),
      ],
    );
    if (updated.rowCount !== 1) return; // A newer lease owns the job.
    await client.query(
      `update app.integration_job_attempts set finished_at=now(),outcome=$3,
         safe_error_code=$4,duration_ms=$5 where integration_job_id=$1 and attempt_number=$2`,
      [
        job.jobId,
        job.attemptNumber,
        outcome.status === 'SUCCESS'
          ? 'SUCCESS'
          : retryable
            ? 'RETRYABLE_ERROR'
            : outcome.status === 'REJECTED'
              ? 'REJECTED'
              : 'UNAVAILABLE',
        errorCode,
        durationMs,
      ],
    );
  });
  return true;
}
