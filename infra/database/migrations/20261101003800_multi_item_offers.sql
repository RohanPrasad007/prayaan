-- An offer may contain several published lots owned by its named seller.
-- offers.lot_id remains the anchor lot for existing links and UI deep links.
drop policy offer_items_create on app.offer_items;
create policy offer_items_create on app.offer_items for insert to vt_api
  with check (exists (
    select 1 from app.offers o join app.product_lots l on l.id=offer_items.lot_id
    where o.id=offer_id and l.seller_business_id=o.seller_business_id
      and l.status='PUBLISHED' and o.status in ('DRAFT','OPEN','COUNTERED')
      and app.actor_offer_party(o.id)));
