-- A buyer-initiated offer is immediately OPEN and still needs its first item.
drop policy offer_items_create on app.offer_items;
create policy offer_items_create on app.offer_items for insert to vt_api
  with check (exists (
    select 1 from app.offers o where o.id=offer_id and o.lot_id=offer_items.lot_id
      and o.status in ('DRAFT','OPEN','COUNTERED') and app.actor_offer_party(o.id)));
