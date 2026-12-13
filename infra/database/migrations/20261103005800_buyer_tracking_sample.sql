-- Buyers can see an approximate, active-trip position for their own order.
-- The raw seven-day driver ping ledger remains restricted to driver and fleet.
create function app.order_tracking_sample(order_id uuid, trip_id uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select case when app.actor_order_buyer($1) and exists (
      select 1 from app.consignments c
      join app.trip_consignments tc on tc.consignment_id=c.id
      join app.trips t on t.id=tc.trip_id and t.status='IN_PROGRESS'
      where c.order_id=$1 and tc.trip_id=$2 and c.status='IN_TRANSIT'
    ) then (
      select jsonb_build_object(
        'latitude',round(p.latitude,2),'longitude',round(p.longitude,2),
        'capturedAt',p.captured_at,'stale',p.captured_at<now()-interval '5 minutes',
        'precision','APPROXIMATE')
      from app.driver_location_pings p
      where p.trip_id=$2 and p.expires_at>now()
      order by p.captured_at desc,p.id desc limit 1
    ) else null end
$$;
revoke all on function app.order_tracking_sample(uuid,uuid) from public;
grant execute on function app.order_tracking_sample(uuid,uuid) to vt_api;
