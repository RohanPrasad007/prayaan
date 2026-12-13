-- Drivers need the item quantities of consignments they carry to record
-- item-level load/unload counts. Do not expose unrelated seller lines.
create function app.actor_order_line_driver(target_order_id uuid, target_seller_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (
    select 1 from app.consignments c join app.trip_consignments tc on tc.consignment_id=c.id
    where c.order_id=$1 and c.seller_business_id=$2 and app.actor_trip_driver(tc.trip_id)
  )
$$;
grant execute on function app.actor_order_line_driver(uuid,uuid) to vt_api;
create policy order_items_driver_read on app.order_items for select to vt_api
  using (app.actor_order_line_driver(order_id,seller_business_id));
