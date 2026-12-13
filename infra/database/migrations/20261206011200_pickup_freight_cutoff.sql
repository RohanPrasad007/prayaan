-- Trip planning is logistical; the commercial cutoff is the first pickup code.
-- Quote submission, buyer acceptance, and code issue lock the same order row.
create or replace function app.lock_invited_quote_order(p_order_id uuid, p_invitation_id uuid) returns boolean
language plpgsql volatile security definer set search_path=pg_catalog,pg_temp as $$
declare
  quotable boolean;
begin
  select o.status in ('PLACED','CONFIRMED') and not exists (
    select 1 from app.pickup_handoff_codes p
    join app.consignments started on started.id=p.consignment_id
    where started.order_id=o.id
  ) into quotable
  from app.orders o
  join app.consignments c on c.order_id=o.id
  join app.freight_quote_invitations i on i.consignment_id=c.id
  where o.id=p_order_id and i.id=p_invitation_id
    and app.actor_member(i.fleet_business_id)
  for update of o;
  return coalesce(quotable,false);
end;
$$;
revoke all on function app.lock_invited_quote_order(uuid,uuid) from public;
grant execute on function app.lock_invited_quote_order(uuid,uuid) to vt_api;

-- Buyer routes cannot rely on pickup-code RLS to observe seller-issued codes.
create function app.freight_pickup_started(p_order_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select exists (
    select 1 from app.pickup_handoff_codes p
    join app.consignments c on c.id=p.consignment_id
    where c.order_id=p_order_id
  );
$$;
revoke all on function app.freight_pickup_started(uuid) from public;
grant execute on function app.freight_pickup_started(uuid) to vt_api;

create function app.lock_pickup_freight_ready(p_consignment_id uuid) returns boolean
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
        where f.consignment_id=c.id and f.source='CARRIER_QUOTE'
          and f.accepted_at is not null and f.superseded_at is null
      )
  );
end;
$$;
revoke all on function app.lock_pickup_freight_ready(uuid) from public;
grant execute on function app.lock_pickup_freight_ready(uuid) to vt_api;

-- Enforce the cutoff for API instances still serving the previous code during rollout.
create function app.enforce_pickup_freight_on_insert() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
  if not app.lock_pickup_freight_ready(new.consignment_id) then
    raise exception 'Accepted carrier freight required before pickup code issue'
      using errcode='23514', constraint='pickup_freight_required';
  end if;
  return new;
end;
$$;
revoke all on function app.enforce_pickup_freight_on_insert() from public;
create trigger pickup_freight_required before insert on app.pickup_handoff_codes
for each row execute function app.enforce_pickup_freight_on_insert();

-- Keep app.trip_freight_ready for older API deployments during the rollout.
