-- Trip incident responses are a record of participant statements, not adjudication.
alter table app.incidents add column response_due_at timestamptz not null default (now()+interval '48 hours');
create table app.incident_updates (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references app.incidents(id),
  actor_user_id text not null references better_auth."user"(id),
  message text not null check (char_length(message) between 2 and 4000),
  created_at timestamptz not null default now()
);
create index incident_updates_incident_idx on app.incident_updates (incident_id,created_at,id);
create index incidents_trip_idx on app.incidents (trip_id,created_at desc);
