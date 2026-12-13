-- One additional whole consignment on an already travelling single-load trip.
-- Accepted loads are bookings, not expiring reservations.
alter table app.vehicles add column accepting_pool_loads boolean not null default true;
create table app.pool_opportunity_dismissals (
  fleet_business_id uuid not null references app.businesses(id),
  transport_request_id uuid not null references app.transport_requests(id),
  created_at timestamptz not null default now(),
  primary key (fleet_business_id,transport_request_id)
);
alter table app.pool_opportunity_dismissals enable row level security;
grant select,insert,delete on app.pool_opportunity_dismissals to vt_api;
create policy pool_dismissals_owner on app.pool_opportunity_dismissals to vt_api
  using (app.actor_member(fleet_business_id) and app.actor_has_capability(fleet_business_id,'FLEET_OPERATOR'))
  with check (app.actor_member(fleet_business_id) and app.actor_has_capability(fleet_business_id,'FLEET_OPERATOR'));

-- Immutable before/after evidence; the current route remains in canonical stops/legs.
create table app.pool_route_revisions (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id),
  transport_request_id uuid not null unique references app.transport_requests(id),
  trip_version integer not null,
  previous_route jsonb not null,
  revised_route jsonb not null,
  current_position jsonb not null,
  operator_note text not null check (length(btrim(operator_note))>=20),
  created_by text not null references better_auth."user"(id),
  created_at timestamptz not null default now(),
  unique(trip_id) -- deliberately one insertion in the pilot
);
alter table app.pool_route_revisions enable row level security;
grant select,insert on app.pool_route_revisions to vt_api;
create policy pool_revisions_read on app.pool_route_revisions for select to vt_api using (app.actor_trip_ok(trip_id));
create policy pool_revisions_create on app.pool_route_revisions for insert to vt_api
  with check (app.actor_trip_owner(trip_id) and created_by=app.actor_id());
-- Only the owner may replace a still-uncompleted planned leg. Completed pickup
-- stop identity/address is retained and the prior route is audited above.
grant update,delete on app.route_stops,app.route_legs,app.trip_leg_consignments to vt_api;
create policy route_stops_pool_update on app.route_stops for update to vt_api
  using (app.actor_trip_owner(trip_id)) with check (app.actor_trip_owner(trip_id));
create policy route_legs_pool_delete on app.route_legs for delete to vt_api using (app.actor_trip_owner(trip_id));
create policy route_members_pool_delete on app.trip_leg_consignments for delete to vt_api using (app.actor_leg_owner(leg_id));

-- Same freight gate for the later pickup; no payment/quote bypass.
create or replace function app.lock_driver_pickup_freight_ready(p_trip_id uuid, p_consignment_id uuid)
returns boolean language plpgsql volatile security definer set search_path=pg_catalog,pg_temp as $$
declare v_order_id uuid;
begin
  select o.id into v_order_id from app.trip_consignments tc
  join app.consignments requested on requested.id=tc.consignment_id
  join app.orders o on o.id=requested.order_id join app.trips t on t.id=tc.trip_id
  join app.driver_assignments a on a.trip_id=t.id join app.drivers d on d.id=a.driver_id
  where tc.trip_id=p_trip_id and tc.consignment_id=p_consignment_id
    and t.status in ('ACKNOWLEDGED','IN_PROGRESS') and a.status='ACKNOWLEDGED'
    and d.auth_user_id=app.actor_id() and requested.status='ASSIGNED' and o.status='CONFIRMED'
  for update of o;
  if v_order_id is null then return false; end if;
  return not exists (select 1 from app.consignments c where c.order_id=v_order_id and c.status<>'CANCELLED'
    and not exists (select 1 from app.freight_estimates f where f.consignment_id=c.id
      and f.source='CARRIER_QUOTE' and f.accepted_at is not null and f.superseded_at is null));
end $$;

-- Seller-facing readiness exposes only order-wide quote state and assignment
-- presence. Individual carrier prices and other sellers' consignment IDs stay private.
create or replace function app.seller_pickup_quote_state(p_consignment_id uuid)
returns table (quote_state text, assignment_ready boolean)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  with visible as (
    select c.id,c.order_id from app.consignments c
    where c.id=p_consignment_id and app.actor_member(c.seller_business_id)
  ), missing as (
    select scope.id,
      exists (
        select 1 from app.freight_estimates f
        where f.consignment_id=scope.id and f.source='CARRIER_QUOTE'
          and f.accepted_at is not null and f.superseded_at is null
      ) as accepted,
      exists (
        select 1 from app.freight_estimates f
        where f.consignment_id=scope.id and f.source='CARRIER_QUOTE'
          and f.accepted_at is null and f.superseded_at is null
          and f.expires_at>now()
      ) as current_quote
    from visible v join app.consignments scope on scope.order_id=v.order_id
    where scope.status<>'CANCELLED'
  )
  select case
    when exists (select 1 from missing where not accepted and not current_quote)
      then 'AWAITING_FLEET'
    when exists (select 1 from missing where not accepted)
      then 'AWAITING_BUYER'
    else 'ACCEPTED'
  end,
  exists (
    select 1 from visible v
    join app.trip_consignments tc on tc.consignment_id=v.id
    join app.trips t on t.id=tc.trip_id
    join app.driver_assignments a on a.trip_id=t.id
    where t.status in ('AWAITING_ACK','ACKNOWLEDGED','IN_PROGRESS')
      and a.status in ('PENDING_ACK','ACKNOWLEDGED')
  )
  from visible;
$$;
revoke all on function app.seller_pickup_quote_state(uuid) from public;
grant execute on function app.seller_pickup_quote_state(uuid) to vt_api;
