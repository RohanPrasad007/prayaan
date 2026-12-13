-- The seller freight lock intentionally denies drivers. Give the current
-- acknowledged driver a separate, scoped order lock for load and departure.
create function app.lock_driver_pickup_freight_ready(p_trip_id uuid, p_consignment_id uuid)
returns boolean
language plpgsql volatile security definer set search_path=pg_catalog,pg_temp as $$
declare
  v_order_id uuid;
begin
  select o.id into v_order_id
  from app.trip_consignments tc
  join app.consignments requested on requested.id=tc.consignment_id
  join app.orders o on o.id=requested.order_id
  join app.trips t on t.id=tc.trip_id
  join app.driver_assignments a on a.trip_id=t.id
  join app.drivers d on d.id=a.driver_id
  where tc.trip_id=p_trip_id and tc.consignment_id=p_consignment_id
    and t.status='ACKNOWLEDGED' and a.status='ACKNOWLEDGED'
    and d.auth_user_id=app.actor_id() and requested.status='ASSIGNED'
    and o.status='CONFIRMED'
  for update of o;
  if v_order_id is null then return false; end if;

  return not exists (
    select 1 from app.consignments c
    where c.order_id=v_order_id and c.status<>'CANCELLED'
      and not exists (
        select 1 from app.freight_estimates f
        where f.consignment_id=c.id and f.source='CARRIER_QUOTE'
          and f.accepted_at is not null and f.superseded_at is null
      )
  );
end;
$$;
revoke all on function app.lock_driver_pickup_freight_ready(uuid,uuid) from public;
grant execute on function app.lock_driver_pickup_freight_ready(uuid,uuid) to vt_api;
