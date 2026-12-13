-- Party-issued e-way evidence. VT does not issue or verify government bills.
create function app.actor_eway_party_ok(p_consignment_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select exists (select 1 from app.consignments c join app.orders o on o.id=c.order_id
    where c.id=$1 and (app.actor_member(c.seller_business_id)
      or app.actor_member(o.buyer_business_id)
      or exists (select 1 from app.trip_consignments tc where tc.consignment_id=c.id
        and app.actor_trip_owner(tc.trip_id))
      or exists (select 1 from app.trip_consignments tc
        join app.driver_assignments a on a.trip_id=tc.trip_id
          and a.status in ('PENDING_ACK','ACKNOWLEDGED','COMPLETED')
        join app.drivers d on d.id=a.driver_id and d.auth_user_id=app.actor_id()
        where tc.consignment_id=c.id)))
$$;
revoke all on function app.actor_eway_party_ok(uuid) from public;
grant execute on function app.actor_eway_party_ok(uuid) to vt_api;
create table app.eway_decisions (
  consignment_id uuid primary key references app.consignments(id) on delete restrict,
  applicability text not null check (applicability in ('REQUIRED','NOT_REQUIRED')),
  reason text not null check (length(reason) between 10 and 1000),
  generator_business_id uuid references app.businesses(id) on delete restrict,
  generator_role text check (generator_role in ('SELLER','BUYER','TRANSPORTER')),
  generator_identifier text,
  version integer not null default 1 check (version > 0),
  decided_by text not null references better_auth."user"(id) on delete restrict,
  updated_at timestamptz not null default now(),
  check ((applicability='REQUIRED' and generator_business_id is not null and generator_role is not null
    and generator_identifier is not null) or
    (applicability='NOT_REQUIRED' and generator_business_id is null and generator_role is null
    and generator_identifier is null))
);
create table app.eway_bill_records (
  id uuid primary key default gen_random_uuid(),
  consignment_id uuid not null references app.consignments(id) on delete restrict,
  decision_version integer not null check (decision_version > 0),
  bill_number text not null check (bill_number ~ '^[0-9]{12}$'),
  invoice_reference text not null check (length(invoice_reference) between 2 and 120),
  issued_at timestamptz not null,
  valid_until timestamptz not null,
  vehicle_number text not null check (length(vehicle_number) between 5 and 20),
  evidence_path text not null check (length(evidence_path) between 10 and 500),
  evidence_mime text not null check (evidence_mime in ('application/pdf','image/jpeg','image/png')),
  evidence_size bigint not null check (evidence_size between 1 and 10485760),
  status text not null default 'UPLOAD_PENDING' check (status in
    ('UPLOAD_PENDING','PARTY_SUPPLIED','MANUALLY_REVIEWED','REJECTED','CANCELLED')),
  submitted_by text not null references better_auth."user"(id) on delete restrict,
  reviewed_by text references better_auth."user"(id) on delete restrict,
  review_note text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (valid_until > issued_at),
  check ((reviewed_by is null and reviewed_at is null) or
    (reviewed_by is not null and reviewed_at is not null and reviewed_by <> submitted_by))
);
create index eway_bill_history on app.eway_bill_records(consignment_id,created_at desc,id desc);
create unique index eway_bill_one_current on app.eway_bill_records(consignment_id)
  where status in ('UPLOAD_PENDING','PARTY_SUPPLIED','MANUALLY_REVIEWED');
create table app.eway_events (
  id uuid primary key default gen_random_uuid(),
  consignment_id uuid not null references app.consignments(id) on delete restrict,
  bill_id uuid references app.eway_bill_records(id) on delete restrict,
  kind text not null check (kind in ('DECIDED','UPLOAD_STARTED','PARTY_SUPPLIED','MANUALLY_REVIEWED','REJECTED','CANCELLED')),
  actor_user_id text not null references better_auth."user"(id) on delete restrict,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index eway_events_history on app.eway_events(consignment_id,created_at,id);
alter table app.eway_decisions enable row level security;
alter table app.eway_bill_records enable row level security;
alter table app.eway_events enable row level security;
grant select,insert,update on app.eway_decisions to vt_api;
grant select,insert,update on app.eway_bill_records to vt_api;
grant select,insert on app.eway_events to vt_api;
create policy eway_decisions_read on app.eway_decisions for select to vt_api
  using (app.actor_eway_party_ok(consignment_id) or app.platform_role() is not null);
create policy eway_decisions_insert on app.eway_decisions for insert to vt_api
  with check (decided_by=app.actor_id() and exists (
    select 1 from app.consignments c join app.business_memberships m
      on m.business_id=c.seller_business_id and m.auth_user_id=app.actor_id()
    where c.id=consignment_id and m.status='ACTIVE' and m.role='OWNER'));
create policy eway_decisions_update on app.eway_decisions for update to vt_api
  using (exists (select 1 from app.consignments c join app.business_memberships m
    on m.business_id=c.seller_business_id and m.auth_user_id=app.actor_id()
    where c.id=consignment_id and m.status='ACTIVE' and m.role='OWNER'))
  with check (decided_by=app.actor_id() and exists (
    select 1 from app.consignments c join app.business_memberships m
      on m.business_id=c.seller_business_id and m.auth_user_id=app.actor_id()
    where c.id=consignment_id and m.status='ACTIVE' and m.role='OWNER'));
create policy eway_bill_read on app.eway_bill_records for select to vt_api
  using (app.actor_eway_party_ok(consignment_id) or app.platform_role() is not null);
create policy eway_bill_insert on app.eway_bill_records for insert to vt_api
  with check (submitted_by=app.actor_id() and exists (
    select 1 from app.eway_decisions d where d.consignment_id=app.eway_bill_records.consignment_id
      and d.applicability='REQUIRED' and d.version=decision_version
      and app.actor_member(d.generator_business_id)));
create policy eway_bill_update on app.eway_bill_records for update to vt_api
  using (app.platform_role() is not null or exists (
    select 1 from app.eway_decisions d join app.consignments c on c.id=d.consignment_id
    where d.consignment_id=app.eway_bill_records.consignment_id
      and (app.actor_member(d.generator_business_id) or app.actor_member(c.seller_business_id))))
  with check (app.platform_role() is not null or exists (
    select 1 from app.eway_decisions d join app.consignments c on c.id=d.consignment_id
    where d.consignment_id=app.eway_bill_records.consignment_id
      and (app.actor_member(d.generator_business_id) or app.actor_member(c.seller_business_id))));
create policy eway_events_read on app.eway_events for select to vt_api
  using (app.actor_eway_party_ok(consignment_id) or app.platform_role() is not null);
create policy eway_events_insert on app.eway_events for insert to vt_api
  with check (actor_user_id=app.actor_id() and
    (app.actor_eway_party_ok(consignment_id) or app.platform_role() is not null));
