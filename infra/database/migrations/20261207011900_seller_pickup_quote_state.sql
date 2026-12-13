-- Seller-facing readiness exposes only order-wide quote state and assignment
-- presence. Individual carrier prices and other sellers' consignment IDs stay private.
create function app.seller_pickup_quote_state(p_consignment_id uuid)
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
    where t.status in ('AWAITING_ACK','ACKNOWLEDGED')
      and a.status in ('PENDING_ACK','ACKNOWLEDGED')
  )
  from visible;
$$;
revoke all on function app.seller_pickup_quote_state(uuid) from public;
grant execute on function app.seller_pickup_quote_state(uuid) to vt_api;
