-- Qualified parameter names avoid ambiguity with joined order_id columns.
drop function app.lock_invited_quote_order(uuid,uuid);
create function app.lock_invited_quote_order(p_order_id uuid, p_invitation_id uuid) returns boolean
language plpgsql volatile security definer set search_path=pg_catalog,pg_temp as $$
declare
  placed boolean;
begin
  select o.status='PLACED' into placed
  from app.orders o
  join app.consignments c on c.order_id=o.id
  join app.freight_quote_invitations i on i.consignment_id=c.id
  where o.id=p_order_id and i.id=p_invitation_id
    and app.actor_member(i.fleet_business_id)
  for update of o;
  return coalesce(placed,false);
end;
$$;
revoke all on function app.lock_invited_quote_order(uuid,uuid) from public;
grant execute on function app.lock_invited_quote_order(uuid,uuid) to vt_api;
