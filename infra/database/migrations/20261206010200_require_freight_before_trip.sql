-- Trip planning must not freeze an order before its carrier freight is accepted.
-- Lock the order to serialize with quote acceptance and revision. The fleet
-- receives only a readiness boolean; order totals remain hidden by RLS.
create function app.trip_freight_ready(p_request_id uuid) returns boolean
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
        where f.consignment_id=c.id and f.source='CARRIER_QUOTE'
          and f.accepted_at is not null and f.superseded_at is null
      )
  );
end;
$$;
revoke all on function app.trip_freight_ready(uuid) from public;
grant execute on function app.trip_freight_ready(uuid) to vt_api;
