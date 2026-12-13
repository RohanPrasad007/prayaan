-- A confirmed API receipt records intake only; it does not imply that a
-- dispatcher or support operator has seen or accepted the request.
create table app.driver_support_requests (
  id uuid primary key default gen_random_uuid(),
  client_request_id uuid not null,
  auth_user_id text not null references better_auth."user"(id),
  driver_id uuid not null references app.drivers(id),
  trip_id uuid references app.trips(id),
  category text not null check (category in ('general','breakdown','weighbridge','documentation')),
  subject text not null check (char_length(btrim(subject)) between 5 and 160),
  description text not null check (char_length(btrim(description)) between 10 and 4000),
  status text not null default 'OPEN' check (status in ('OPEN','IN_REVIEW','RESOLVED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (auth_user_id, client_request_id)
);
create index driver_support_requests_owner_idx on app.driver_support_requests
  (auth_user_id, created_at desc, id desc);

alter table app.driver_support_requests enable row level security;
create policy driver_support_requests_read on app.driver_support_requests for select to vt_api
  using (auth_user_id = app.actor_id());
create policy driver_support_requests_create on app.driver_support_requests for insert to vt_api
  with check (auth_user_id = app.actor_id() and exists (
    select 1 from app.drivers d where d.id = driver_id and d.auth_user_id = app.actor_id() and d.status = 'ACTIVE'
  ));
grant select, insert on app.driver_support_requests to vt_api;
