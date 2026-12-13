-- Operator-only integration registry and safe job history. No provider secrets
-- or raw request/response payloads live in these tables.
create table app.integration_provider_configs (
  id uuid primary key default gen_random_uuid(),
  provider_code text not null,
  integration_type text not null,
  environment text not null check (environment in ('LOCAL','DEV','STAGING','PRODUCTION')),
  mode text not null check (mode in ('LIVE','SANDBOX','DEMO','DISABLED')),
  enabled boolean not null default false,
  config_version integer not null default 1,
  secret_reference text,
  public_config jsonb not null default '{}'::jsonb,
  capabilities jsonb not null default '{}'::jsonb,
  last_health_status text,
  last_health_checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_code,integration_type,environment)
);
create table app.integration_jobs (
  id uuid primary key default gen_random_uuid(),
  provider_config_id uuid not null references app.integration_provider_configs(id),
  related_resource_type text,
  related_resource_id uuid,
  job_status text not null default 'PENDING' check (job_status in ('PENDING','RUNNING','SUCCEEDED','FAILED','RETRY_WAIT','UNAVAILABLE','DEMO')),
  request_correlation_id uuid not null default gen_random_uuid(),
  idempotency_key text,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  locked_by text,
  last_error_code text,
  safe_result jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (provider_config_id,idempotency_key)
);
create index integration_jobs_pending_idx on app.integration_jobs (next_attempt_at,created_at)
  where job_status in ('PENDING','RETRY_WAIT');
create index integration_jobs_stale_idx on app.integration_jobs (locked_at)
  where job_status='RUNNING';
create table app.integration_job_attempts (
  id uuid primary key default gen_random_uuid(),
  integration_job_id uuid not null references app.integration_jobs(id),
  attempt_number integer not null check (attempt_number > 0),
  started_at timestamptz not null,
  finished_at timestamptz,
  outcome text check (outcome in ('SUCCESS','REJECTED','UNAVAILABLE','RETRYABLE_ERROR')),
  safe_error_code text,
  duration_ms integer check (duration_ms >= 0),
  created_at timestamptz not null default now(),
  unique (integration_job_id,attempt_number)
);
create index integration_job_attempts_job_idx on app.integration_job_attempts (integration_job_id,attempt_number);

alter table app.integration_provider_configs enable row level security;
alter table app.integration_jobs enable row level security;
alter table app.integration_job_attempts enable row level security;
revoke all on app.integration_provider_configs,app.integration_jobs,app.integration_job_attempts from vt_api,anon,authenticated,service_role;
revoke all on all sequences in schema app from anon,authenticated,service_role;

insert into app.integration_provider_configs (provider_code,integration_type,environment,mode,enabled)
values ('VT_FAKE','HEALTH_PROBE','LOCAL','DEMO',true);
