-- A seller-declared package contains this many listing sale units.
-- Legacy listings stay null: a package conversion must never be invented.
alter table app.product_lots
  add column units_per_pack numeric(18,4)
    check (units_per_pack > 0);

-- Preserve the declared conversion at purchase time even if the listing changes.
alter table app.order_items
  add column units_per_pack_snapshot numeric(18,4)
    check (units_per_pack_snapshot > 0);
