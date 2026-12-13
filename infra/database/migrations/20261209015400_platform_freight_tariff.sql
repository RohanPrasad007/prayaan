-- Add published platform freight without rewriting historical agreed bookings.
alter table app.freight_estimates drop constraint freight_estimates_source_check;
alter table app.freight_estimates add constraint freight_estimates_source_check check(source in ('DEMO','CARRIER_QUOTE','PLATFORM_TARIFF'));
alter table app.freight_estimates add column pricing_snapshot jsonb;
alter table app.consignments add column estimated_delivery_at timestamptz;
alter table app.freight_estimates drop constraint freight_superseded_accepted_check;
alter table app.freight_estimates add constraint freight_superseded_accepted_check check(superseded_at is null or accepted_at is not null or source in ('CARRIER_QUOTE','PLATFORM_TARIFF'));
alter table app.freight_estimates add constraint platform_price_snapshot_check check(source<>'PLATFORM_TARIFF' or (pricing_snapshot is not null and distance_m>0 and route_duration_seconds>0 and quote_terms is not null and expires_at is not null));
create unique index one_current_platform_price on app.freight_estimates(consignment_id) where source='PLATFORM_TARIFF' and superseded_at is null;
create policy platform_freight_candidate_read on app.freight_estimates for select to vt_api
  using(source='PLATFORM_TARIFF' and app.actor_consignment_ok(consignment_id));

-- Bind only inside the request's atomic claim; the operator cannot enter or change a price.
create function app.bind_platform_freight(p_request_id uuid,p_fleet_id uuid) returns void
language plpgsql volatile security definer set search_path=pg_catalog,pg_temp as $$
declare cargo_id uuid;
begin
  select r.consignment_id into cargo_id from app.transport_requests r
  where r.id=p_request_id and r.owner_business_id=p_fleet_id and r.status in ('ACCEPTED','ASSIGNED')
    and app.actor_member(p_fleet_id) and app.actor_has_capability(p_fleet_id,'FLEET_OPERATOR') for update;
  if cargo_id is null then raise exception 'Claimed request required'; end if;
  update app.freight_estimates set carrier_business_id=p_fleet_id
    where consignment_id=cargo_id and source='PLATFORM_TARIFF' and accepted_at is not null
      and superseded_at is null and carrier_business_id is null;
end $$;
revoke all on function app.bind_platform_freight(uuid,uuid) from public;
grant execute on function app.bind_platform_freight(uuid,uuid) to vt_api;

create or replace function app.trip_freight_ready(p_request_id uuid) returns boolean
language plpgsql volatile security definer set search_path=pg_catalog,pg_temp as $$
declare
  v_order_id uuid;
begin
  select o.id into v_order_id
  from app.transport_requests r
  join app.consignments requested on requested.id=r.consignment_id
  join app.orders o on o.id=requested.order_id
  where r.id=p_request_id and o.status='CONFIRMED'
    and (app.actor_member(r.owner_business_id)
      or (r.owner_business_id is null and r.status='OPEN'
        and app.actor_pool_request_eligible(r.consignment_id)))
  for update of o;

  if v_order_id is null then return false; end if;

  return not exists (
    select 1 from app.consignments c
    where c.order_id=v_order_id and c.status <> 'CANCELLED'
      and not exists (
        select 1 from app.freight_estimates f
        where f.consignment_id=c.id and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF')
          and f.accepted_at is not null and f.superseded_at is null
      )
  );
end;
$$;

create or replace function app.lock_pickup_freight_ready(p_consignment_id uuid) returns boolean
language plpgsql volatile security definer set search_path=pg_catalog,pg_temp as $$
declare
  v_order_id uuid;
begin
  select o.id into v_order_id
  from app.consignments requested
  join app.orders o on o.id=requested.order_id
  where requested.id=p_consignment_id and o.status='CONFIRMED'
    and app.actor_member(requested.seller_business_id)
  for update of o;
  if v_order_id is null then return false; end if;

  return not exists (
    select 1 from app.consignments c
    where c.order_id=v_order_id and c.status <> 'CANCELLED'
      and not exists (
        select 1 from app.freight_estimates f
        where f.consignment_id=c.id and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF')
          and f.accepted_at is not null and f.superseded_at is null
      )
  );
end;
$$;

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
      and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF') and f.accepted_at is not null and f.superseded_at is null));
end $$;

create or replace function app.driver_pickup_readiness(p_trip_id uuid)
returns table (
  consignment_id uuid,
  trip_status text,
  assignment_status text,
  driver_duty_status text,
  consignment_status text,
  cargo_ready boolean,
  order_status text,
  freight_accepted boolean,
  quote_state text,
  challenge_state text,
  latest_code_issued_at timestamptz
)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  with current_assignment as (
    select a.trip_id,a.driver_id,a.status,d.duty_status
    from app.driver_assignments a
    join app.drivers d on d.id=a.driver_id
    where a.trip_id=p_trip_id and a.status in ('PENDING_ACK','ACKNOWLEDGED')
      and d.auth_user_id=app.actor_id()
  )
  select c.id,t.status,a.status,a.duty_status,c.status,c.is_cargo_ready,o.status,
    not exists (
      select 1 from app.consignments scope
      where scope.order_id=c.order_id and scope.status<>'CANCELLED'
        and not exists (
          select 1 from app.freight_estimates f
          where f.consignment_id=scope.id and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF')
            and f.accepted_at is not null and f.superseded_at is null
        )
    ),
    case
      when not exists (
        select 1 from app.consignments scope
        where scope.order_id=c.order_id and scope.status<>'CANCELLED'
          and not exists (
            select 1 from app.freight_estimates f
            where f.consignment_id=scope.id and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF')
              and f.accepted_at is not null and f.superseded_at is null
          )
      ) then 'ACCEPTED'
      when exists (
        select 1 from app.consignments scope
        where scope.order_id=c.order_id and scope.status<>'CANCELLED'
          and not exists (
            select 1 from app.freight_estimates f
            where f.consignment_id=scope.id and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF')
              and f.accepted_at is not null and f.superseded_at is null
          )
          and not exists (
            select 1 from app.freight_estimates f
            where f.consignment_id=scope.id and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF')
              and f.accepted_at is null and f.superseded_at is null
              and f.expires_at>now()
          )
      ) then 'AWAITING_FLEET'
      else 'AWAITING_BUYER'
    end,
    case
      when code.id is null then 'NONE'
      when code.consumed_at is not null and code.verified_by_driver_id=a.driver_id then 'VERIFIED'
      when code.consumed_at is not null then 'VERIFIED_OTHER_DRIVER'
      when code.revoked_at is not null then 'REVOKED'
      when code.attempts>=5 then 'LOCKED'
      when code.expires_at<=now() then 'EXPIRED'
      else 'ACTIVE'
    end,
    code.created_at
  from current_assignment a
  join app.trips t on t.id=a.trip_id
  join app.trip_consignments tc on tc.trip_id=t.id
  join app.consignments c on c.id=tc.consignment_id
  join app.orders o on o.id=c.order_id
  left join lateral (
    select code.id,code.created_at,code.consumed_at,code.verified_by_driver_id,
      code.revoked_at,code.attempts,code.expires_at
    from app.pickup_handoff_codes code
    where code.trip_id=t.id and code.consignment_id=c.id
    order by code.created_at desc,code.id desc limit 1
  ) code on true
  order by c.id;
$$;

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
        where f.consignment_id=scope.id and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF')
          and f.accepted_at is not null and f.superseded_at is null
      ) as accepted,
      exists (
        select 1 from app.freight_estimates f
        where f.consignment_id=scope.id and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF')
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

create or replace function app.direct_bank_pickup_ready(p_consignment_id uuid) returns boolean
language plpgsql volatile security definer set search_path=pg_catalog,pg_temp as $$
declare
  cargo record;
  quote record;
  instruction record;
  goods_amount bigint;
  goods_ok boolean := false;
  freight_ok boolean := false;
  has_direct_bank boolean := false;
begin
  if not app.actor_consignment_ok(p_consignment_id) then return false; end if;
  select c.order_id,c.seller_business_id into cargo
    from app.consignments c where c.id=p_consignment_id;
  if not found then return false; end if;
  select coalesce(sum(i.line_total_minor),0) into goods_amount
    from app.order_items i where i.order_id=cargo.order_id
      and i.seller_business_id=cargo.seller_business_id;
  select f.id,f.carrier_business_id,f.amount_minor into quote
    from app.freight_estimates f where f.consignment_id=p_consignment_id
      and f.accepted_at is not null and f.superseded_at is null
      and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF')
    order by f.accepted_at desc,f.id desc limit 1;
  for instruction in
    select purpose,status,payee_business_id,amount_minor,freight_estimate_id
      from app.direct_bank_instructions
      where consignment_id=p_consignment_id order by id for share
  loop
    has_direct_bank := true;
    if instruction.purpose='GOODS' and instruction.status='PAYEE_CONFIRMED'
      and instruction.payee_business_id=cargo.seller_business_id
      and instruction.amount_minor=goods_amount then
      goods_ok := true;
    end if;
    if instruction.purpose='FREIGHT' and instruction.status='PAYEE_CONFIRMED'
      and quote.id is not null and instruction.payee_business_id=quote.carrier_business_id
      and instruction.freight_estimate_id=quote.id
      and instruction.amount_minor=quote.amount_minor then
      freight_ok := true;
    end if;
  end loop;
  if not has_direct_bank then return true; end if;
  return goods_ok and freight_ok;
end
$$;

