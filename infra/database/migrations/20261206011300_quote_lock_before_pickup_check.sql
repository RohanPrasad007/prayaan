-- A quote transaction must acquire the order lock before reading the pickup
-- cutoff. The earlier single SELECT could evaluate the cutoff before waiting
-- for a concurrent pickup-code transaction to release the order row.
create or replace function app.lock_invited_quote_order(p_order_id uuid, p_invitation_id uuid) returns boolean
language plpgsql volatile security definer set search_path=pg_catalog,pg_temp as $$
declare
  v_status text;
begin
  select o.status::text into v_status
  from app.orders o
  join app.consignments c on c.order_id=o.id
  join app.freight_quote_invitations i on i.consignment_id=c.id
  where o.id=p_order_id and i.id=p_invitation_id
    and app.actor_member(i.fleet_business_id)
  for update of o;
  if v_status not in ('PLACED','CONFIRMED') or v_status is null then return false; end if;

  return not exists (
    select 1 from app.pickup_handoff_codes p
    join app.consignments started on started.id=p.consignment_id
    where started.order_id=p_order_id
  );
end;
$$;
revoke all on function app.lock_invited_quote_order(uuid,uuid) from public;
grant execute on function app.lock_invited_quote_order(uuid,uuid) to vt_api;
