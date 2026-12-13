-- Trade-specific, versioned tolerances. A policy is active only after both
-- buyer and seller business owners approve the same immutable proposal.
create table app.consignment_weight_policies (
  id uuid primary key default gen_random_uuid(),
  consignment_id uuid not null references app.consignments(id) on delete restrict,
  commodity_id uuid not null references app.commodities(id) on delete restrict,
  version integer not null check (version > 0),
  ordered_to_loaded_bp integer not null check (ordered_to_loaded_bp between 0 and 10000),
  loaded_to_unloaded_bp integer not null check (loaded_to_unloaded_bp between 0 and 10000),
  status text not null default 'PENDING' check (status in ('PENDING','ACTIVE','SUPERSEDED')),
  proposed_by text not null references better_auth."user"(id) on delete restrict,
  buyer_approved_by text references better_auth."user"(id) on delete restrict,
  seller_approved_by text references better_auth."user"(id) on delete restrict,
  proposed_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique (consignment_id,version),
  check ((status='PENDING' and accepted_at is null) or
    (status<>'PENDING' and buyer_approved_by is not null and
      seller_approved_by is not null and accepted_at is not null))
);
create unique index consignment_weight_policy_pending_idx on app.consignment_weight_policies(consignment_id)
  where status='PENDING';
create unique index consignment_weight_policy_active_idx on app.consignment_weight_policies(consignment_id)
  where status='ACTIVE';
create index consignment_weight_policy_history_idx on app.consignment_weight_policies(consignment_id,version desc);

create table app.load_weight_assessments (
  load_event_id uuid primary key references app.load_events(id) on delete restrict,
  policy_id uuid references app.consignment_weight_policies(id) on delete restrict,
  baseline_kind text not null check (baseline_kind in ('ORDERED','LOADED')),
  baseline_weight_kg numeric(14,3) not null check (baseline_weight_kg >= 0),
  measured_weight_kg numeric(14,3) not null check (measured_weight_kg >= 0),
  delta_weight_kg numeric(14,3) not null,
  delta_percent text,
  classification text not null check (classification in ('EXACT','WITHIN','ABOVE','UNCONFIGURED','NO_BASELINE')),
  measurement_source text not null check (measurement_source in ('DRIVER_REPORTED','OPERATOR_CONFIRMED','CERTIFIED_SCALE')),
  scale_precision_g integer check (scale_precision_g between 1 and 10000),
  gross_weight_kg numeric(14,3),
  tare_weight_kg numeric(14,3),
  created_at timestamptz not null default now(),
  check ((gross_weight_kg is null and tare_weight_kg is null)
    or (gross_weight_kg is not null and tare_weight_kg is not null
      and gross_weight_kg>=tare_weight_kg and gross_weight_kg-tare_weight_kg=measured_weight_kg))
);

alter table app.consignment_weight_policies enable row level security;
alter table app.load_weight_assessments enable row level security;
grant select,insert,update on app.consignment_weight_policies to vt_api;
grant select,insert on app.load_weight_assessments to vt_api;
create policy consignment_weight_policies_read on app.consignment_weight_policies for select to vt_api
  using (exists (select 1 from app.consignments c join app.orders o on o.id=c.order_id
    where c.id=consignment_id and (app.actor_member(c.seller_business_id)
      or app.actor_member(o.buyer_business_id) or exists
        (select 1 from app.trip_consignments tc join app.trips t on t.id=tc.trip_id
          where tc.consignment_id=c.id and app.actor_member(t.owner_business_id)))));
create policy consignment_weight_policies_insert on app.consignment_weight_policies for insert to vt_api
  with check (proposed_by=app.actor_id() and exists
    (select 1 from app.consignments c join app.orders o on o.id=c.order_id
      where c.id=consignment_id and (app.actor_member(c.seller_business_id)
        or app.actor_member(o.buyer_business_id))));
create policy consignment_weight_policies_update on app.consignment_weight_policies for update to vt_api
  using (exists (select 1 from app.consignments c join app.orders o on o.id=c.order_id
    where c.id=consignment_id and (app.actor_member(c.seller_business_id)
      or app.actor_member(o.buyer_business_id))))
  with check (exists (select 1 from app.consignments c join app.orders o on o.id=c.order_id
    where c.id=consignment_id and (app.actor_member(c.seller_business_id)
      or app.actor_member(o.buyer_business_id))));
create policy load_weight_assessments_read on app.load_weight_assessments for select to vt_api
  using (exists (select 1 from app.load_events e where e.id=load_event_id and app.actor_trip_ok(e.trip_id)));
create policy load_weight_assessments_insert on app.load_weight_assessments for insert to vt_api
  with check (exists (select 1 from app.load_events e where e.id=load_event_id and app.actor_driver(e.driver_id)));
