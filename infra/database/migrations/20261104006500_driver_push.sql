create table app.driver_push_tokens (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references app.drivers(id),
  device_id uuid not null,
  expo_token text not null unique,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(driver_id,device_id)
);
create index driver_push_tokens_active_idx on app.driver_push_tokens(driver_id) where revoked_at is null;
alter table app.driver_push_tokens enable row level security;
grant select,insert,update on app.driver_push_tokens to vt_api;
create policy driver_push_tokens_own on app.driver_push_tokens for all to vt_api
  using (exists (select 1 from app.drivers d where d.id=driver_id and d.auth_user_id=app.actor_id()))
  with check (exists (select 1 from app.drivers d where d.id=driver_id and d.auth_user_id=app.actor_id()));

create table app.driver_push_deliveries (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references app.notifications(id),
  token_id uuid not null references app.driver_push_tokens(id),
  status text not null default 'PENDING' check (status in ('PENDING','SENDING','WAITING_RECEIPT','DELIVERED','FAILED')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  expo_receipt_id text,
  safe_error_code text,
  created_at timestamptz not null default now(),
  unique(notification_id,token_id)
);
create index driver_push_deliveries_due_idx on app.driver_push_deliveries(next_attempt_at,id)
  where status in ('PENDING','SENDING','WAITING_RECEIPT');
alter table app.driver_push_deliveries enable row level security;
-- The system worker alone processes delivery attempts.
