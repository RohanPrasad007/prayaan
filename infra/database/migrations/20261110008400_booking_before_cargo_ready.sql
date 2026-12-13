alter table app.product_lots add column origin_location jsonb;
alter table app.consignments
  add column is_cargo_ready boolean not null default false,
  add column target_pickup_at timestamptz,
  add column scheduled_delivery_at timestamptz;

update app.consignments set is_cargo_ready=true
  where status in ('READY','IN_TRANSIT','DELIVERY_PENDING_CONFIRMATION','DELIVERED');

create or replace function app.fleet_corridor_match(fleet_id uuid, consignment_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,extensions,pg_temp as $$
  select app.actor_member($1) and exists (
    select 1 from app.fleet_service_corridors fc
    join app.businesses b on b.id=fc.fleet_business_id and b.status='ACTIVE'
    join app.business_capabilities cap on cap.business_id=b.id
      and cap.capability='FLEET_OPERATOR' and cap.status='ACTIVE'
    join app.consignments c on c.id=$2 and c.status in ('PENDING','READY')
    join app.orders o on o.id=c.order_id and o.status='CONFIRMED'
    where fc.fleet_business_id=$1 and (
      (lower(btrim(c.origin->>'city'))=fc.origin_city
       and lower(btrim(c.destination->>'city'))=fc.destination_city)
      or (fc.origin_geog is not null and c.origin_geog is not null and c.destination_geog is not null
        and extensions.ST_DWithin(fc.origin_geog,c.origin_geog,fc.radius_m)
        and extensions.ST_DWithin(fc.destination_geog,c.destination_geog,fc.radius_m))
    )
  )
$$;

create table app.pickup_handoff_codes (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null,
  consignment_id uuid not null,
  issued_by_auth_user_id text not null references better_auth."user"(id),
  code_hash text not null,
  attempts integer not null default 0 check (attempts between 0 and 5),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  revoked_at timestamptz,
  verified_by_driver_id uuid references app.drivers(id),
  created_at timestamptz not null default now(),
  foreign key (trip_id,consignment_id) references app.trip_consignments(trip_id,consignment_id)
);
create index pickup_handoff_consignment_idx on app.pickup_handoff_codes(consignment_id,created_at desc);
create unique index pickup_handoff_one_open_idx on app.pickup_handoff_codes(consignment_id)
  where consumed_at is null and revoked_at is null;
alter table app.pickup_handoff_codes enable row level security;
create policy pickup_handoff_read on app.pickup_handoff_codes for select to vt_api
  using (app.actor_consignment_ok(consignment_id));
create policy pickup_handoff_create on app.pickup_handoff_codes for insert to vt_api
  with check (issued_by_auth_user_id=app.actor_id() and exists (
    select 1 from app.consignments c where c.id=consignment_id and app.actor_member(c.seller_business_id)));
create policy pickup_handoff_write on app.pickup_handoff_codes for update to vt_api
  using (app.actor_consignment_ok(consignment_id)) with check (app.actor_consignment_ok(consignment_id));
grant select,insert,update on app.pickup_handoff_codes to vt_api;
