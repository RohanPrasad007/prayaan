-- Row locking also requires the request UPDATE policy. Sellers may inspect
-- state, but must not gain permission to update a carrier-owned request.
create function app.lock_seller_transport_request_status(consignment_id uuid) returns text
language sql volatile security definer set search_path=pg_catalog,pg_temp as $$
  select r.status from app.transport_requests r
  where r.consignment_id=$1 and app.actor_consignment_seller($1)
  for update
$$;
revoke all on function app.lock_seller_transport_request_status(uuid) from public;
grant execute on function app.lock_seller_transport_request_status(uuid) to vt_api;
