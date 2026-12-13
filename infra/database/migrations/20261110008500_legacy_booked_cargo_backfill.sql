-- Before this release, assigning a trip only happened after seller readiness.
update app.consignments set is_cargo_ready=true where status='ASSIGNED';

-- Reuse the seller-confirmed pickup address for existing listings when known.
update app.product_lots l set origin_location=(
  select c.origin from app.order_items i
  join app.consignments c on c.order_id=i.order_id and c.seller_business_id=i.seller_business_id
  where i.lot_id=l.id and nullif(btrim(c.origin->>'city'),'') is not null
  order by c.created_at desc limit 1
)
where l.origin_location is null and exists (
  select 1 from app.order_items i join app.consignments c
    on c.order_id=i.order_id and c.seller_business_id=i.seller_business_id
  where i.lot_id=l.id and nullif(btrim(c.origin->>'city'),'') is not null
);
