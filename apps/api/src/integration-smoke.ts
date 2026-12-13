import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { adminPool, pool } from './db.js';
import { processIntegrationOne } from './integration-worker.js';
import type { IntegrationAdapter } from './integrations.js';

async function createJob(providerConfigId: string): Promise<string> {
  const result = await adminPool.query<{ id: string }>(
    'insert into app.integration_jobs (provider_config_id,idempotency_key) values ($1,$2) returning id',
    [providerConfigId, `integration-smoke:${randomUUID()}`],
  );
  assert.ok(result.rows[0]);
  return result.rows[0].id;
}

async function main(): Promise<void> {
  const jobIds: string[] = [];
  let disabledConfigId: string | undefined;
  let fakeConfigId: string | undefined;
  const fakeProviderCode = `SMOKE_FAKE_${randomUUID().replaceAll('-', '')}`;
  const fakeAdapter: IntegrationAdapter = {
    async execute(command) {
      return {
        status: 'SUCCESS',
        sourceFreshness: 'SANDBOX',
        providerReference: `smoke:${command.jobId}`,
      };
    },
  };
  const smokeResolver = (
    providerCode: string,
  ): IntegrationAdapter | undefined =>
    providerCode === fakeProviderCode ? fakeAdapter : undefined;
  try {
    const privilege = await pool.query<{ can_read: boolean }>(
      "select has_table_privilege(current_user,'app.integration_jobs','SELECT') as can_read",
    );
    assert.equal(
      privilege.rows[0]?.can_read,
      false,
      'API role must not access operator job history',
    );

    const config = await adminPool.query<{ id: string }>(
      `insert into app.integration_provider_configs
       (provider_code,integration_type,environment,mode,enabled)
       values ($1,'HEALTH_PROBE','LOCAL','SANDBOX',true) returning id`,
      [fakeProviderCode],
    );
    fakeConfigId = config.rows[0]?.id;
    assert.ok(fakeConfigId, 'Test provider configuration was not created');

    const successId = await createJob(fakeConfigId);
    jobIds.push(successId);
    assert.equal(await processIntegrationOne(successId, smokeResolver), true);
    const success = await adminPool.query<{
      job_status: string;
      mode: string;
      status: string;
      attempt_count: number;
    }>(
      `select job_status,safe_result->>'mode' as mode,safe_result->>'status' as status,attempt_count
       from app.integration_jobs where id=$1`,
      [successId],
    );
    assert.deepEqual(success.rows[0], {
      job_status: 'SUCCEEDED',
      mode: 'SANDBOX',
      status: 'SUCCESS',
      attempt_count: 1,
    });

    // Simulate a worker dying after claiming a job. The next lease must close
    // the orphaned attempt and create a new one before executing the adapter.
    const recoveredId = await createJob(fakeConfigId);
    jobIds.push(recoveredId);
    await adminPool.query(
      `update app.integration_jobs set job_status='RUNNING',attempt_count=1,
         locked_at=now()-interval '6 minutes',locked_by='crashed-worker' where id=$1`,
      [recoveredId],
    );
    await adminPool.query(
      `insert into app.integration_job_attempts (integration_job_id,attempt_number,started_at)
       values ($1,1,now()-interval '6 minutes')`,
      [recoveredId],
    );
    assert.equal(await processIntegrationOne(recoveredId, smokeResolver), true);
    const recovered = await adminPool.query<{
      job_status: string;
      attempt_count: number;
    }>(
      'select job_status,attempt_count from app.integration_jobs where id=$1',
      [recoveredId],
    );
    assert.deepEqual(recovered.rows[0], {
      job_status: 'SUCCEEDED',
      attempt_count: 2,
    });
    const attempts = await adminPool.query<{
      attempt_number: number;
      outcome: string;
      safe_error_code: string | null;
    }>(
      `select attempt_number,outcome,safe_error_code from app.integration_job_attempts
       where integration_job_id=$1 order by attempt_number`,
      [recoveredId],
    );
    assert.deepEqual(attempts.rows, [
      {
        attempt_number: 1,
        outcome: 'RETRYABLE_ERROR',
        safe_error_code: 'LEASE_EXPIRED',
      },
      { attempt_number: 2, outcome: 'SUCCESS', safe_error_code: null },
    ]);

    const disabled = await adminPool.query<{ id: string }>(
      `insert into app.integration_provider_configs
       (provider_code,integration_type,environment,mode,enabled)
       values ($1,'HEALTH_PROBE','LOCAL','DISABLED',false) returning id`,
      [`SMOKE_DISABLED_${randomUUID().replaceAll('-', '')}`],
    );
    assert.ok(disabled.rows[0]);
    disabledConfigId = disabled.rows[0].id;
    const disabledId = await createJob(disabledConfigId);
    jobIds.push(disabledId);
    assert.equal(await processIntegrationOne(disabledId), true);
    const unavailable = await adminPool.query<{
      job_status: string;
      last_error_code: string;
    }>(
      'select job_status,last_error_code from app.integration_jobs where id=$1',
      [disabledId],
    );
    assert.deepEqual(unavailable.rows[0], {
      job_status: 'UNAVAILABLE',
      last_error_code: 'PROVIDER_DISABLED',
    });
    console.log(
      'Test-scoped integration adapter, lease recovery, disabled provider and API-role isolation verified',
    );
  } finally {
    for (const id of jobIds) {
      await adminPool.query(
        'delete from app.integration_job_attempts where integration_job_id=$1',
        [id],
      );
      await adminPool.query('delete from app.integration_jobs where id=$1', [
        id,
      ]);
    }
    if (disabledConfigId)
      await adminPool.query(
        'delete from app.integration_provider_configs where id=$1',
        [disabledConfigId],
      );
    if (fakeConfigId)
      await adminPool.query(
        'delete from app.integration_provider_configs where id=$1',
        [fakeConfigId],
      );
    await Promise.all([adminPool.end(), pool.end()]);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
