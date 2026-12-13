-- Driver-submitted demo evidence, buyer-issued delivery handoff codes, and
-- explicitly non-official e-way bill records for integration testing.
alter table app.drivers drop constraint if exists drivers_kyc_status_check;
alter table app.drivers add constraint drivers_kyc_status_check
  check (kyc_status in ('NOT_STARTED','PENDING','SUBMITTED','APPROVED','REJECTED','DEMO','MANUAL_REVIEW'));
alter table app.drivers add column kyc_submitted_at timestamptz;
alter table app.drivers add column kyc_consent_version text;

create table app.driver_kyc_assets (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references app.drivers(id),
  document_type text not null check (document_type in ('AADHAAR_FRONT','AADHAAR_BACK','DRIVING_LICENSE')),
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg','image/png')),
  max_bytes integer not null check (max_bytes > 0 and max_bytes <= 6000000),
  status text not null default 'PENDING' check (status in ('PENDING','READY','REJECTED')),
  verified_at timestamptz,
  submitted_at timestamptz,
  created_at timestamptz not null default now()
);
create index driver_kyc_assets_driver_idx on app.driver_kyc_assets (driver_id,created_at desc);
alter table app.driver_kyc_assets enable row level security;
create policy driver_kyc_assets_read on app.driver_kyc_assets for select to vt_api
  using (app.actor_driver(driver_id) or exists (
    select 1 from app.drivers d where d.id=driver_id and app.actor_member(d.owner_business_id)));
create policy driver_kyc_assets_create on app.driver_kyc_assets for insert to vt_api
  with check (app.actor_driver(driver_id));
create policy driver_kyc_assets_write on app.driver_kyc_assets for update to vt_api
  using (app.actor_driver(driver_id)) with check (app.actor_driver(driver_id));

create table app.delivery_handoff_codes (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id),
  issued_by_auth_user_id text not null references better_auth."user"(id),
  code_hash text not null,
  attempts integer not null default 0 check (attempts between 0 and 5),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  revoked_at timestamptz,
  verified_by_driver_id uuid references app.drivers(id),
  verified_evidence_id uuid references app.evidence_records(id),
  created_at timestamptz not null default now()
);
create index delivery_handoff_trip_idx on app.delivery_handoff_codes (trip_id,created_at desc);
create unique index delivery_handoff_one_open_idx on app.delivery_handoff_codes (trip_id)
  where consumed_at is null and revoked_at is null;
alter table app.delivery_handoff_codes enable row level security;
create policy delivery_handoff_read on app.delivery_handoff_codes for select to vt_api
  using (app.actor_trip_ok(trip_id));
create policy delivery_handoff_create on app.delivery_handoff_codes for insert to vt_api
  with check (app.actor_trip_ok(trip_id) and issued_by_auth_user_id=app.actor_id());
create policy delivery_handoff_write on app.delivery_handoff_codes for update to vt_api
  using (app.actor_trip_ok(trip_id)) with check (app.actor_trip_ok(trip_id));

create table app.demo_eway_bills (
  id uuid primary key default gen_random_uuid(),
  consignment_id uuid not null unique references app.consignments(id),
  trip_id uuid references app.trips(id),
  demo_reference text not null unique check (demo_reference like 'DEMO-EWB-%'),
  status text not null default 'SIMULATED' check (status in ('SIMULATED','EXPIRED_DEMO','CANCELLED_DEMO')),
  origin_pincode text check (origin_pincode ~ '^[0-9]{6}$'),
  destination_pincode text check (destination_pincode ~ '^[0-9]{6}$'),
  vehicle_number text,
  hsn_code text,
  generated_at timestamptz not null default now(),
  valid_until timestamptz not null,
  created_by_auth_user_id text not null references better_auth."user"(id),
  updated_at timestamptz not null default now(),
  check (valid_until>generated_at)
);
create index demo_eway_trip_idx on app.demo_eway_bills (trip_id);
alter table app.demo_eway_bills enable row level security;
create policy demo_eway_read on app.demo_eway_bills for select to vt_api
  using (app.actor_consignment_ok(consignment_id));
create policy demo_eway_create on app.demo_eway_bills for insert to vt_api
  with check (app.actor_consignment_ok(consignment_id) and created_by_auth_user_id=app.actor_id());
create policy demo_eway_write on app.demo_eway_bills for update to vt_api
  using (app.actor_consignment_ok(consignment_id)) with check (app.actor_consignment_ok(consignment_id));

create table app.demo_eway_vehicle_events (
  id uuid primary key default gen_random_uuid(),
  demo_eway_bill_id uuid not null references app.demo_eway_bills(id),
  previous_vehicle_number text,
  vehicle_number text not null,
  reason_code text not null check (reason_code in ('BREAKDOWN','TRANSSHIPMENT')),
  reason_remark text not null,
  actor_user_id text not null references better_auth."user"(id),
  created_at timestamptz not null default now()
);
create index demo_eway_vehicle_events_bill_idx on app.demo_eway_vehicle_events (demo_eway_bill_id,created_at);
alter table app.demo_eway_vehicle_events enable row level security;
create policy demo_eway_vehicle_events_read on app.demo_eway_vehicle_events for select to vt_api
  using (exists (select 1 from app.demo_eway_bills b where b.id=demo_eway_bill_id
    and app.actor_consignment_ok(b.consignment_id)));
create policy demo_eway_vehicle_events_create on app.demo_eway_vehicle_events for insert to vt_api
  with check (actor_user_id=app.actor_id() and exists (
    select 1 from app.demo_eway_bills b where b.id=demo_eway_bill_id
      and app.actor_consignment_ok(b.consignment_id)));
