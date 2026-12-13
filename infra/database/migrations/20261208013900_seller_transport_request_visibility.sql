-- Sellers must see the transport request state before changing a physical
-- packing declaration. The earlier read policy exposed it to buyers/fleets
-- but hid accepted requests from the seller.
create function app.actor_consignment_seller(consignment_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select exists (
    select 1 from app.consignments c
    where c.id=$1 and app.actor_member(c.seller_business_id)
  )
$$;
revoke all on function app.actor_consignment_seller(uuid) from public;
grant execute on function app.actor_consignment_seller(uuid) to vt_api;

create policy transport_requests_seller_read on app.transport_requests
  for select to vt_api using (app.actor_consignment_seller(consignment_id));
