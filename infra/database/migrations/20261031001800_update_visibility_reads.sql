-- PostgreSQL retrieves rows for UPDATE/DELETE only when they are visible to
-- the SELECT policy as well (verified empirically: an UPDATE whose USING
-- clause passed still matched zero rows while the SELECT policy hid them).
-- This widens two SELECT policies so they are supersets of their UPDATE
-- USING clauses:
--
--   * orders_read: trip drivers advance order status during trip execution
--     (start/delivery) but are neither buyer nor seller.
--   * driver_assignments_read: buyers complete assignments on delivery
--     confirmation and cancel them during pre-loading cancellation.

drop policy if exists orders_read on app.orders;
create policy orders_read on app.orders for select to vt_api
  using (
    app.actor_member(orders.buyer_business_id)
    or exists (
      select 1 from app.order_items i
      where i.order_id = orders.id and app.actor_member(i.seller_business_id))
    or exists (
      select 1 from app.trip_consignments tc
      join app.consignments c on c.id = tc.consignment_id
      where c.order_id = orders.id and app.actor_trip_driver(tc.trip_id))
  );

drop policy if exists driver_assignments_read on app.driver_assignments;
create policy driver_assignments_read on app.driver_assignments for select to vt_api
  using (
    app.actor_trip_owner(trip_id)
    or app.actor_driver(driver_id)
    or app.actor_trip_participant(trip_id)
  );
