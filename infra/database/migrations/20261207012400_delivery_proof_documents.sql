-- Immutable VT proof assembled from a confirmed buyer handoff and recorded
-- unload. It is an application record, not an official transport document.
create table app.delivery_proof_documents (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id) on delete restrict,
  consignment_id uuid not null references app.consignments(id) on delete restrict,
  version integer not null check (version > 0),
  snapshot jsonb not null,
  snapshot_digest text not null check (snapshot_digest ~ '^[0-9a-f]{64}$'),
  created_by text not null references better_auth."user"(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (trip_id,consignment_id,version),
  unique (trip_id,consignment_id,snapshot_digest),
  foreign key (trip_id,consignment_id) references app.trip_consignments(trip_id,consignment_id)
);
create index delivery_proof_documents_latest on app.delivery_proof_documents(trip_id,consignment_id,version desc);
alter table app.delivery_proof_documents enable row level security;
grant select,insert on app.delivery_proof_documents to vt_api;
create policy delivery_proof_documents_read on app.delivery_proof_documents for select to vt_api
  using (app.actor_consignment_ok(consignment_id));
create policy delivery_proof_documents_create on app.delivery_proof_documents for insert to vt_api
  with check (created_by=app.actor_id() and app.actor_consignment_ok(consignment_id));
