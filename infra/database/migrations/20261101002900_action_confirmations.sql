-- Short-lived email step-up challenges for sensitive business transitions.
-- The code itself is never stored; its HMAC is bound to an actor, action,
-- resource and current resource version. Consumption is atomic with the
-- business transition.
create table app.action_confirmations (
  id uuid primary key default gen_random_uuid(),
  actor_user_id text not null references better_auth."user"(id),
  action text not null check (action in ('ACCEPT_OFFER','CONFIRM_DELIVERY')),
  resource_id uuid not null,
  resource_version bigint not null check (resource_version > 0),
  code_hash text not null,
  attempts integer not null default 0 check (attempts between 0 and 3),
  verified_at timestamptz,
  consumed_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index action_confirmations_actor_recent on app.action_confirmations (actor_user_id,created_at desc);
alter table app.action_confirmations enable row level security;
create policy action_confirmations_read on app.action_confirmations for select to vt_api
  using (actor_user_id = app.actor_id());
create policy action_confirmations_create on app.action_confirmations for insert to vt_api
  with check (actor_user_id = app.actor_id());
create policy action_confirmations_write on app.action_confirmations for update to vt_api
  using (actor_user_id = app.actor_id()) with check (actor_user_id = app.actor_id());
grant select,insert,update on app.action_confirmations to vt_api;
revoke delete on app.action_confirmations from vt_api;
