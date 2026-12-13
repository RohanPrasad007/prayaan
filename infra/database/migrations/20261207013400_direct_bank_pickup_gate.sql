-- Recheck direct-bank credit under row locks at pickup. Existing demo-only
-- orders have no direct-bank instructions and continue through their own gates.
create function app.direct_bank_pickup_ready(p_consignment_id uuid) returns boolean
language plpgsql volatile security definer set search_path=pg_catalog,pg_temp as $$
declare
  cargo record;
  quote record;
  instruction record;
  goods_amount bigint;
  goods_ok boolean := false;
  freight_ok boolean := false;
  has_direct_bank boolean := false;
begin
  if not app.actor_consignment_ok(p_consignment_id) then return false; end if;
  select c.order_id,c.seller_business_id into cargo
    from app.consignments c where c.id=p_consignment_id;
  if not found then return false; end if;
  select coalesce(sum(i.line_total_minor),0) into goods_amount
    from app.order_items i where i.order_id=cargo.order_id
      and i.seller_business_id=cargo.seller_business_id;
  select f.id,f.carrier_business_id,f.amount_minor into quote
    from app.freight_estimates f where f.consignment_id=p_consignment_id
      and f.accepted_at is not null and f.superseded_at is null
      and f.source='CARRIER_QUOTE'
    order by f.accepted_at desc,f.id desc limit 1;
  for instruction in
    select purpose,status,payee_business_id,amount_minor,freight_estimate_id
      from app.direct_bank_instructions
      where consignment_id=p_consignment_id order by id for share
  loop
    has_direct_bank := true;
    if instruction.purpose='GOODS' and instruction.status='PAYEE_CONFIRMED'
      and instruction.payee_business_id=cargo.seller_business_id
      and instruction.amount_minor=goods_amount then
      goods_ok := true;
    end if;
    if instruction.purpose='FREIGHT' and instruction.status='PAYEE_CONFIRMED'
      and quote.id is not null and instruction.payee_business_id=quote.carrier_business_id
      and instruction.freight_estimate_id=quote.id
      and instruction.amount_minor=quote.amount_minor then
      freight_ok := true;
    end if;
  end loop;
  if not has_direct_bank then return true; end if;
  return goods_ok and freight_ok;
end
$$;
revoke all on function app.direct_bank_pickup_ready(uuid) from public;
grant execute on function app.direct_bank_pickup_ready(uuid) to vt_api;
