-- Fixes the three SELECT policies from 001600 whose expressions scan their
-- own table. PostgreSQL re-evaluates SELECT policies for the rows returned by
-- INSERT ... RETURNING, using the INSERT statement's snapshot — a snapshot
-- that cannot see the row being inserted. A self-referencing subquery was
-- therefore always false for new rows (and with no applicable SELECT policy
-- the check fails closed), so lot/order/trip creation returned
-- "new row violates row-level security policy".
--
-- The replacement expressions reference the new row's own columns directly
-- and correlate only to OTHER tables (which are inserted in earlier
-- statements of the same transaction, and are therefore visible).

-- Lots: published listings for everyone, own listings (incl. drafts) for the
-- seller, and lots already ordered by the actor (buyers restocking on
-- cancellation read through the order_items correlation, which exists by then).
drop policy if exists lots_read on app.product_lots;
create policy lots_read on app.product_lots for select to vt_api
  using (
    status = 'PUBLISHED'
    or app.actor_member(seller_business_id)
    or exists (
      select 1 from app.order_items i
      where i.lot_id = product_lots.id and app.actor_order_buyer(i.order_id))
  );

-- Orders: the buyer via the row's own column (true at INSERT RETURNING time),
-- sellers via their order_items.
drop policy if exists orders_read on app.orders;
create policy orders_read on app.orders for select to vt_api
  using (
    app.actor_member(orders.buyer_business_id)
    or exists (
      select 1 from app.order_items i
      where i.order_id = orders.id and app.actor_member(i.seller_business_id))
  );

-- Trips: the owner via the row's own column (true at INSERT RETURNING time),
-- assigned drivers and buyer/seller participants via other tables.
drop policy if exists trips_read on app.trips;
create policy trips_read on app.trips for select to vt_api
  using (
    app.actor_member(trips.owner_business_id)
    or app.actor_trip_driver(trips.id)
    or app.actor_trip_participant(trips.id)
  );
