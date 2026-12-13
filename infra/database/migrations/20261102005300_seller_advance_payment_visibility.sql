-- Participating sellers need proof of the buyer's aggregate demo advance.
-- The API exposes only the latest ADVANCE record, but tenant RLS also permits
-- seller members to read payment records for orders containing their items.
drop policy if exists payment_records_read on app.order_payment_records;
create policy payment_records_read on app.order_payment_records for select to vt_api
  using (app.actor_order_side(order_id));
