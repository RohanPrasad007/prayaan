-- The fleet cannot read order buyer rows through ordinary RLS, so expose only
-- the distinct parties to a trip it owns for creation of approval requests.
create function app.trip_approval_parties(wanted_trip_id uuid) returns table (business_id uuid)
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select distinct party.business_id from (
    select c.seller_business_id as business_id from app.trip_consignments tc
      join app.consignments c on c.id=tc.consignment_id where tc.trip_id=wanted_trip_id
    union
    select o.buyer_business_id from app.trip_consignments tc
      join app.consignments c on c.id=tc.consignment_id
      join app.orders o on o.id=c.order_id where tc.trip_id=wanted_trip_id
  ) party where app.actor_trip_owner(wanted_trip_id)
$$;
revoke all on function app.trip_approval_parties(uuid) from public,anon,authenticated,service_role;
grant execute on function app.trip_approval_parties(uuid) to vt_api;
