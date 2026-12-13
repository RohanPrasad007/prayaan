-- The buyer may pay the goods advance before a carrier has quoted.
-- A carrier can then quote the confirmed order while the buyer still controls acceptance.
create or replace function app.lock_invited_quote_order(p_order_id uuid, p_invitation_id uuid) returns boolean
language plpgsql volatile security definer set search_path=pg_catalog,pg_temp as $$
declare
  quotable boolean;
begin
  select o.status in ('PLACED','CONFIRMED') and not exists (
    select 1 from app.trip_consignments tc
    join app.consignments planned on planned.id=tc.consignment_id
    where planned.order_id=o.id
  ) and (o.status='PLACED' or not exists (
    select 1 from app.freight_estimates accepted
    where accepted.consignment_id=c.id and accepted.accepted_at is not null
      and accepted.superseded_at is null
  )) into quotable
  from app.orders o
  join app.consignments c on c.order_id=o.id
  join app.freight_quote_invitations i on i.consignment_id=c.id
  where o.id=p_order_id and i.id=p_invitation_id
    and app.actor_member(i.fleet_business_id)
  for update of o;
  return coalesce(quotable,false);
end;
$$;
revoke all on function app.lock_invited_quote_order(uuid,uuid) from public;
grant execute on function app.lock_invited_quote_order(uuid,uuid) to vt_api;
