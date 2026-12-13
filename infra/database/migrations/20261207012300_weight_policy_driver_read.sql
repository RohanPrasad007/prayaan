-- A trip driver must see the approved tolerance when recording weight.
drop policy consignment_weight_policies_read on app.consignment_weight_policies;
create policy consignment_weight_policies_read on app.consignment_weight_policies for select to vt_api
  using (exists (select 1 from app.consignments c join app.orders o on o.id=c.order_id
    where c.id=consignment_id and (app.actor_member(c.seller_business_id)
      or app.actor_member(o.buyer_business_id) or exists
        (select 1 from app.trip_consignments tc
          where tc.consignment_id=c.id and app.actor_trip_ok(tc.trip_id)))));
