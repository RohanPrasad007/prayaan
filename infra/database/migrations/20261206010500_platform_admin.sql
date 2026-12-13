-- Platform grants are independent of business ownership. Bootstrap the first
-- owner with the operator-only provision-platform-owner script.
create table app.platform_staff (
  auth_user_id text primary key references better_auth."user"(id) on delete restrict,
  role text not null check (role in ('PLATFORM_OWNER','SUPPORT_OPERATOR')),
  active boolean not null default true,
  granted_by text references better_auth."user"(id),
  granted_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table app.platform_staff enable row level security;
create policy platform_staff_self_read on app.platform_staff for select to vt_api
  using (auth_user_id=app.actor_id());
grant select on app.platform_staff to vt_api;

create function app.platform_role() returns text language sql stable security definer
  set search_path=pg_catalog,pg_temp as $$
  select s.role from app.platform_staff s
  where s.auth_user_id=app.actor_id() and s.active
$$;
revoke all on function app.platform_role() from public;
grant execute on function app.platform_role() to vt_api;
create function app.platform_staff_active(target_user_id text) returns boolean language sql stable security definer
  set search_path=pg_catalog,pg_temp as $$
  select exists(select 1 from app.platform_staff where auth_user_id=target_user_id and active)
$$;
revoke all on function app.platform_staff_active(text) from public;
grant execute on function app.platform_staff_active(text) to vt_api;

create policy platform_staff_cases on app.driver_support_requests for select to vt_api
  using (app.platform_role() is not null);
create policy platform_staff_disputes on app.order_disputes for select to vt_api
  using (app.platform_role() is not null);
create policy platform_staff_incidents on app.incidents for select to vt_api
  using (app.platform_role() is not null);
create policy platform_staff_businesses on app.businesses for select to vt_api
  using (app.platform_role() is not null);
create policy platform_staff_orders on app.orders for select to vt_api
  using (app.platform_role() is not null);
create policy platform_staff_trips on app.trips for select to vt_api
  using (app.platform_role() is not null);
create policy platform_staff_trip_events on app.trip_events for select to vt_api
  using (app.platform_role() is not null);

-- Worker internals remain private; only aggregate counts and a heartbeat are
-- exposed to authorized staff by the API.
create policy platform_staff_heartbeat on app.worker_heartbeat for select to vt_api
  using (app.platform_role() is not null);
grant select on app.worker_heartbeat to vt_api;
create policy platform_staff_jobs on app.integration_jobs for select to vt_api
  using (app.platform_role() is not null);
grant select on app.integration_jobs to vt_api;
create policy platform_staff_outbox on app.outbox_events for select to vt_api
  using (app.platform_role() is not null);
grant select on app.outbox_events to vt_api;

create table app.platform_case_triage (
  case_kind text not null check (case_kind in ('SUPPORT','DISPUTE','INCIDENT')),
  case_id uuid not null,
  assigned_to text references better_auth."user"(id),
  updated_by text not null references better_auth."user"(id),
  updated_at timestamptz not null default now(),
  primary key (case_kind,case_id)
);
create table app.platform_case_notes (
  id uuid primary key default gen_random_uuid(),
  case_kind text not null check (case_kind in ('SUPPORT','DISPUTE','INCIDENT')),
  case_id uuid not null,
  body text not null check (char_length(btrim(body)) between 2 and 2000),
  created_by text not null references better_auth."user"(id),
  created_at timestamptz not null default now()
);
create index platform_case_notes_case_idx on app.platform_case_notes(case_kind,case_id,created_at desc);
create table app.platform_audit (
  id uuid primary key default gen_random_uuid(),
  actor_user_id text not null references better_auth."user"(id),
  action text not null,
  target_kind text,
  target_id text,
  reason text,
  request_id text,
  idempotency_key uuid,
  created_at timestamptz not null default now(),
  unique (actor_user_id,action,idempotency_key)
);
create index platform_audit_recent_idx on app.platform_audit(created_at desc,id desc);
alter table app.platform_case_triage enable row level security;
alter table app.platform_case_notes enable row level security;
alter table app.platform_audit enable row level security;
create policy platform_triage_read on app.platform_case_triage for select to vt_api using (app.platform_role() is not null);
create policy platform_triage_insert on app.platform_case_triage for insert to vt_api with check (app.platform_role() is not null and updated_by=app.actor_id());
create policy platform_triage_update on app.platform_case_triage for update to vt_api using (app.platform_role() is not null) with check (app.platform_role() is not null and updated_by=app.actor_id());
create policy platform_notes_read on app.platform_case_notes for select to vt_api using (app.platform_role() is not null);
create policy platform_notes_insert on app.platform_case_notes for insert to vt_api with check (app.platform_role() is not null and created_by=app.actor_id());
create policy platform_audit_read on app.platform_audit for select to vt_api using (app.platform_role()='PLATFORM_OWNER');
create policy platform_audit_insert on app.platform_audit for insert to vt_api with check (app.platform_role() is not null and actor_user_id=app.actor_id());
grant select,insert,update on app.platform_case_triage to vt_api;
grant select,insert on app.platform_case_notes,app.platform_audit to vt_api;

-- Narrow role mutation through a checked function; runtime never receives
-- direct write rights to platform_staff.
create function app.set_platform_staff(target_user_id text,new_role text,enabled boolean)
returns void language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
  if app.platform_role() is distinct from 'PLATFORM_OWNER' then raise exception 'platform owner required'; end if;
  if new_role not in ('PLATFORM_OWNER','SUPPORT_OPERATOR') then raise exception 'invalid platform role'; end if;
  if not exists (select 1 from better_auth."user" where id=target_user_id) then raise exception 'user not found'; end if;
  perform pg_advisory_xact_lock(71824001);
  if target_user_id=app.actor_id() and (not enabled or new_role<>'PLATFORM_OWNER') and
    (select count(*) from app.platform_staff where active and role='PLATFORM_OWNER') <= 1
    then raise exception 'cannot revoke last platform owner'; end if;
  insert into app.platform_staff(auth_user_id,role,active,granted_by)
    values(target_user_id,new_role,enabled,app.actor_id())
    on conflict(auth_user_id) do update set role=excluded.role,active=excluded.active,
      granted_by=excluded.granted_by,updated_at=now();
end $$;
revoke all on function app.set_platform_staff(text,text,boolean) from public;
grant execute on function app.set_platform_staff(text,text,boolean) to vt_api;
