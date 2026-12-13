-- Enforce the buyer/seller business boundary below all API entry points.
-- Existing historical rows remain untouched; new cart/order lines must differ.
create function app.reject_same_business_cart_item() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  if exists (
    select 1 from app.carts c
    join app.product_lots l on l.id = new.lot_id
    where c.id = new.cart_id and c.buyer_business_id = l.seller_business_id
  ) then
    raise exception 'A business cannot buy its own listing' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function app.reject_same_business_cart_item() from public, anon, authenticated, service_role, vt_api;
create trigger cart_items_reject_same_business
before insert or update of cart_id, lot_id on app.cart_items
for each row execute function app.reject_same_business_cart_item();

create function app.reject_same_business_order_item() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  if exists (
    select 1 from app.orders o
    join app.product_lots l on l.id = new.lot_id
    where o.id = new.order_id and
      (o.buyer_business_id = l.seller_business_id or new.seller_business_id <> l.seller_business_id)
  ) then
    raise exception 'Order buyer and listing seller must differ and seller must match listing' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function app.reject_same_business_order_item() from public, anon, authenticated, service_role, vt_api;
create trigger order_items_reject_same_business
before insert or update of order_id, lot_id, seller_business_id on app.order_items
for each row execute function app.reject_same_business_order_item();
