-- Link only the reporting driver's verified INCIDENT evidence from the same trip.
-- Composite foreign keys prevent cross-trip, cross-driver, and non-incident links
-- even if a future API route omits one of those checks.
create unique index incidents_id_trip_reporter_idx
  on app.incidents (id,trip_id,reported_by);
create unique index evidence_records_incident_link_idx
  on app.evidence_records (id,trip_id,driver_id,kind);

create table app.incident_evidence (
  incident_id uuid not null,
  evidence_id uuid not null unique,
  trip_id uuid not null,
  reported_by text not null,
  driver_id uuid not null,
  kind text not null default 'INCIDENT' check (kind = 'INCIDENT'),
  created_at timestamptz not null default now(),
  primary key (incident_id,evidence_id),
  foreign key (incident_id,trip_id,reported_by)
    references app.incidents (id,trip_id,reported_by) on delete cascade,
  foreign key (evidence_id,trip_id,driver_id,kind)
    references app.evidence_records (id,trip_id,driver_id,kind)
);
create index incident_evidence_trip_idx on app.incident_evidence (trip_id,incident_id);

alter table app.incident_evidence enable row level security;
revoke all on app.incident_evidence from public,anon,authenticated;
grant select,insert on app.incident_evidence to vt_api;
create policy incident_evidence_read on app.incident_evidence for select to vt_api
  using (app.actor_trip_ok(trip_id));
create policy incident_evidence_create on app.incident_evidence for insert to vt_api
  with check (reported_by = app.actor_id() and app.actor_driver(driver_id)
    and app.actor_trip_driver(trip_id));
