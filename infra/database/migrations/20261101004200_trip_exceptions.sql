create table app.trip_exceptions (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id),
  assignment_id uuid not null references app.driver_assignments(id),
  driver_id uuid not null references app.drivers(id),
  reported_by_auth_user_id text not null references better_auth."user"(id),
  kind text not null check (kind in ('BREAKDOWN','DRIVER_UNAVAILABLE','DELAY','SAFETY','OTHER')),
  description text not null check (length(description) between 10 and 2000),
  status text not null default 'OPEN' check (status in ('OPEN','RESOLVED')),
  resolution_note text,
  resolved_by_auth_user_id text references better_auth."user"(id),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  check ((status='OPEN' and resolved_at is null and resolved_by_auth_user_id is null)
    or (status='RESOLVED' and resolved_at is not null and resolved_by_auth_user_id is not null))
);
create index trip_exceptions_trip_status on app.trip_exceptions (trip_id,status,created_at desc);
alter table app.trip_exceptions enable row level security;
create policy trip_exceptions_read on app.trip_exceptions for select to vt_api
  using (app.actor_trip_owner(trip_id) or app.actor_driver(driver_id));
create policy trip_exceptions_create on app.trip_exceptions for insert to vt_api
  with check (reported_by_auth_user_id=app.actor_id() and app.actor_driver(driver_id)
    and exists (select 1 from app.driver_assignments a
      where a.id=assignment_id and a.trip_id=trip_id and a.driver_id=driver_id
        and a.status='ACKNOWLEDGED'));
create policy trip_exceptions_resolve on app.trip_exceptions for update to vt_api
  using (app.actor_trip_owner(trip_id)) with check (app.actor_trip_owner(trip_id));
