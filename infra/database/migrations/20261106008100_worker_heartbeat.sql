-- One private row records successful worker ticks even when there is no work.
create table app.worker_heartbeat (
  singleton boolean primary key default true check (singleton),
  last_completed_at timestamptz not null
);
alter table app.worker_heartbeat enable row level security;
-- Only the owner worker and operator status endpoint use this table.
