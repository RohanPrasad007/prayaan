-- A confirmed consignment may enter a shared pool before a carrier claims it.
-- Existing carrier-targeted requests retain their owner and status unchanged.
alter table app.transport_requests alter column owner_business_id drop not null;
alter table app.transport_requests add constraint transport_requests_claim_owner_check
  check (status not in ('ASSIGNED','REJECTED') or owner_business_id is not null);
create index transport_requests_open_pool_idx on app.transport_requests (created_at desc,id)
  where owner_business_id is null and status='OPEN';

-- A corridor is an exact, case-normalized city pair. Fleet owners opt in;
-- requests with an unknown origin remain pooled but undiscoverable until READY.
create table app.fleet_service_corridors (
  id uuid primary key default gen_random_uuid(),
  fleet_business_id uuid not null references app.businesses(id),
  origin_city text not null check (length(origin_city) between 2 and 100 and origin_city=lower(btrim(origin_city))),
  destination_city text not null check (length(destination_city) between 2 and 100 and destination_city=lower(btrim(destination_city))),
  created_at timestamptz not null default now(),
  unique (fleet_business_id,origin_city,destination_city)
);
create index fleet_service_corridors_fleet_idx on app.fleet_service_corridors (fleet_business_id);
alter table app.fleet_service_corridors enable row level security;
grant select,insert,delete on app.fleet_service_corridors to vt_api;
create policy fleet_service_corridors_read on app.fleet_service_corridors for select to vt_api
  using (app.actor_member(fleet_business_id));
create policy fleet_service_corridors_create on app.fleet_service_corridors for insert to vt_api
  with check (app.actor_member(fleet_business_id)
    and app.actor_has_capability(fleet_business_id,'FLEET_OPERATOR'));
create policy fleet_service_corridors_delete on app.fleet_service_corridors for delete to vt_api
  using (app.actor_member(fleet_business_id));

create function app.fleet_corridor_match(fleet_id uuid, consignment_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select app.actor_member($1) and exists (
    select 1 from app.fleet_service_corridors fc
    join app.businesses b on b.id=fc.fleet_business_id and b.status='ACTIVE'
    join app.business_capabilities cap on cap.business_id=b.id
      and cap.capability='FLEET_OPERATOR' and cap.status='ACTIVE'
    join app.consignments c on c.id=$2 and c.status='READY'
    join app.orders o on o.id=c.order_id and o.status='CONFIRMED'
    where fc.fleet_business_id=$1
      and lower(btrim(c.origin->>'city'))=fc.origin_city
      and lower(btrim(c.destination->>'city'))=fc.destination_city
  )
$$;
revoke all on function app.fleet_corridor_match(uuid,uuid) from public;
grant execute on function app.fleet_corridor_match(uuid,uuid) to vt_api;

create function app.actor_pool_request_eligible(consignment_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select exists (
    select 1 from app.business_memberships m
    where m.auth_user_id=app.actor_id() and m.status='ACTIVE'
      and app.fleet_corridor_match(m.business_id,$1)
  )
$$;
revoke all on function app.actor_pool_request_eligible(uuid) from public;
grant execute on function app.actor_pool_request_eligible(uuid) to vt_api;

-- Fleet discovery can read the READY consignment for a matching pooled request.
create or replace function app.actor_consignment_ok(consignment_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select exists (
    select 1 from app.consignments c where c.id=$1 and (
      app.actor_order_buyer(c.order_id)
      or app.actor_member(c.seller_business_id)
      or exists (select 1 from app.trip_consignments tc
        where tc.consignment_id=c.id and app.actor_trip_ok(tc.trip_id))
      or exists (select 1 from app.transport_requests r where r.consignment_id=c.id
        and app.actor_member(r.owner_business_id))
      or exists (select 1 from app.transport_requests r where r.consignment_id=c.id
        and r.owner_business_id is null and r.status='OPEN'
        and app.actor_pool_request_eligible(c.id))
    ))
$$;

drop policy transport_requests_read on app.transport_requests;
create policy transport_requests_read on app.transport_requests for select to vt_api
  using (app.actor_member(owner_business_id)
    or app.actor_consignment_buyer(consignment_id)
    or (owner_business_id is null and status='OPEN'
      and app.actor_pool_request_eligible(consignment_id)));
drop policy transport_requests_create on app.transport_requests;
create policy transport_requests_create on app.transport_requests for insert to vt_api
  with check (app.actor_consignment_buyer(consignment_id)
    and (owner_business_id is null
      or app.actor_has_capability(owner_business_id,'FLEET_OPERATOR')));
drop policy transport_requests_write on app.transport_requests;
create policy transport_requests_write on app.transport_requests for update to vt_api
  using (app.actor_member(owner_business_id)
    or app.actor_consignment_buyer(consignment_id)
    or (owner_business_id is null and status='OPEN'
      and app.actor_pool_request_eligible(consignment_id)))
  with check ((app.actor_member(owner_business_id)
    or app.actor_consignment_buyer(consignment_id))
    and (owner_business_id is null
      or app.actor_has_capability(owner_business_id,'FLEET_OPERATOR')));

-- A carrier needs only a reference and buyer identity for dispatch. Do not
-- broaden orders_read, which would expose aggregate prices and payments.
create function app.transport_request_order_summary(request_id uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select jsonb_build_object('orderRef',o.public_ref,'buyerBusinessId',o.buyer_business_id)
  from app.transport_requests r
  join app.consignments c on c.id=r.consignment_id
  join app.orders o on o.id=c.order_id
  where r.id=$1 and (
    app.actor_consignment_buyer(c.id)
    or app.actor_member(r.owner_business_id)
    or (r.owner_business_id is null and r.status='OPEN'
      and app.actor_pool_request_eligible(c.id))
  )
$$;
revoke all on function app.transport_request_order_summary(uuid) from public;
grant execute on function app.transport_request_order_summary(uuid) to vt_api;
