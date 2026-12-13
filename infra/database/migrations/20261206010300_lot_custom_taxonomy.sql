-- Preserve seller-entered taxonomy without adding unreviewed values to the
-- operator-managed reference catalogue.
alter table app.product_lots
  add column category_id uuid references app.commodity_categories(id),
  add column subcategory_name text,
  add column custom_category_name text,
  add column custom_commodity_name text;

update app.product_lots l set
  category_id = c.category_id,
  subcategory_name = nullif(c.specification_schema->>'subcategory', '')
from app.commodities c where c.id = l.commodity_id;

alter table app.product_lots
  add constraint lot_custom_taxonomy_shape check (
    (category_id is null or custom_category_name is null)
    and (custom_category_name is null or length(btrim(custom_category_name)) between 2 and 120)
    and (subcategory_name is null or length(btrim(subcategory_name)) between 2 and 120)
    and (custom_commodity_name is null or length(btrim(custom_commodity_name)) between 2 and 160)
    and (custom_commodity_name is null or (subcategory_name is not null and (category_id is not null or custom_category_name is not null)))
    and (commodity_id is null or custom_commodity_name is null)
    and (commodity_id is null or custom_category_name is null)
    and (custom_category_name is null or custom_commodity_name is not null)
  );

create index product_lots_category_idx on app.product_lots (category_id, status, updated_at desc);
