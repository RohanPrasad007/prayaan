-- Explicit commercial agreement for a measured variance. No payment movement
-- or automatic order-total mutation is performed by this record.
create table app.weight_adjustment_agreements (
  id uuid primary key default gen_random_uuid(),
  load_event_id uuid not null references app.load_events(id) on delete restrict,
  consignment_id uuid not null references app.consignments(id) on delete restrict,
  version integer not null check (version > 0),
  amount_minor bigint not null check (amount_minor between -1000000000000000 and 1000000000000000),
  currency text not null default 'INR' check (currency='INR'),
  reason text not null check (length(reason) between 10 and 1000),
  status text not null default 'PROPOSED' check (status in ('PROPOSED','CONFIRMED','DISPUTED','SUPERSEDED')),
  proposed_by text not null references better_auth."user"(id) on delete restrict,
  buyer_approved_by text references better_auth."user"(id) on delete restrict,
  seller_approved_by text references better_auth."user"(id) on delete restrict,
  proposed_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unique (load_event_id,version),
  check ((status='PROPOSED' and confirmed_at is null)
    or status='DISPUTED'
    or (status in ('CONFIRMED','SUPERSEDED') and confirmed_at is not null)),
  check (confirmed_at is null or (buyer_approved_by is not null and seller_approved_by is not null))
);
create unique index weight_adjustment_one_open on app.weight_adjustment_agreements(load_event_id)
  where status='PROPOSED';
create unique index weight_adjustment_one_confirmed on app.weight_adjustment_agreements(load_event_id)
  where status='CONFIRMED';
create table app.weight_adjustment_events (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null references app.weight_adjustment_agreements(id) on delete restrict,
  kind text not null check (kind in ('PROPOSED','APPROVED','DISPUTED','CONFIRMED','SUPERSEDED')),
  actor_user_id text not null references better_auth."user"(id) on delete restrict,
  business_id uuid not null references app.businesses(id) on delete restrict,
  note text,
  created_at timestamptz not null default now()
);
create index weight_adjustment_events_history on app.weight_adjustment_events(agreement_id,created_at,id);
alter table app.weight_adjustment_agreements enable row level security;
alter table app.weight_adjustment_events enable row level security;
grant select,insert,update on app.weight_adjustment_agreements to vt_api;
grant select,insert on app.weight_adjustment_events to vt_api;
create policy weight_adjustment_agreements_read on app.weight_adjustment_agreements for select to vt_api
  using (app.actor_consignment_ok(consignment_id));
create policy weight_adjustment_agreements_create on app.weight_adjustment_agreements for insert to vt_api
  with check (proposed_by=app.actor_id() and app.actor_consignment_ok(consignment_id));
create policy weight_adjustment_agreements_update on app.weight_adjustment_agreements for update to vt_api
  using (app.actor_consignment_ok(consignment_id)) with check (app.actor_consignment_ok(consignment_id));
create policy weight_adjustment_events_read on app.weight_adjustment_events for select to vt_api
  using (exists (select 1 from app.weight_adjustment_agreements a where a.id=agreement_id));
create policy weight_adjustment_events_create on app.weight_adjustment_events for insert to vt_api
  with check (actor_user_id=app.actor_id() and exists
    (select 1 from app.weight_adjustment_agreements a where a.id=agreement_id));
