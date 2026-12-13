-- Device-submitted trip positions are short-lived operational records.
-- No buyer or seller has raw location access. The worker purges expired rows.
create table app.driver_location_pings (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id),
  driver_id uuid not null references app.drivers(id),
  client_event_id uuid not null,
  latitude numeric(9,6) not null check (latitude between -90 and 90),
  longitude numeric(9,6) not null check (longitude between -180 and 180),
  accuracy_m numeric(8,2) not null check (accuracy_m >= 0 and accuracy_m <= 5000),
  captured_at timestamptz not null,
  received_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  unique (driver_id, client_event_id)
);
create index driver_location_trip_latest on app.driver_location_pings (trip_id, captured_at desc);
create index driver_location_expiry on app.driver_location_pings (expires_at);
alter table app.driver_location_pings enable row level security;
create policy driver_location_read on app.driver_location_pings for select to vt_api
  using (app.actor_driver(driver_id) or app.actor_trip_owner(trip_id));
create policy driver_location_create on app.driver_location_pings for insert to vt_api
  with check (app.actor_driver(driver_id) and exists (
    select 1 from app.driver_assignments a join app.trips t on t.id=a.trip_id
    where a.trip_id=driver_location_pings.trip_id and a.driver_id=driver_location_pings.driver_id
      and a.status in ('ACKNOWLEDGED','COMPLETED')
      and t.status in ('IN_PROGRESS','DELIVERY_PENDING_CONFIRMATION','DELIVERED')
      and driver_location_pings.captured_at >= a.acknowledged_at
  ));
