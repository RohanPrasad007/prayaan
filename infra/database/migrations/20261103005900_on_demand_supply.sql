-- A seller may explicitly offer production beyond its on-hand stock.
-- On-demand orders create a supply obligation and do not decrement stock.
alter table app.product_lots add column supply_mode text not null default 'STOCKED'
  check (supply_mode in ('STOCKED','ON_DEMAND'));
alter table app.product_lots add column lead_time_days integer
  check (lead_time_days between 1 and 365);
alter table app.product_lots add constraint on_demand_lead_time_required
  check (supply_mode='STOCKED' or lead_time_days is not null);
alter table app.order_items add column stock_reserved_qty numeric(18,4) not null default 0
  check (stock_reserved_qty>=0 and stock_reserved_qty<=quantity);
update app.order_items set stock_reserved_qty=quantity;
alter table app.order_items add column supply_mode_snapshot text not null default 'STOCKED'
  check (supply_mode_snapshot in ('STOCKED','ON_DEMAND'));
create table app.listing_supply_versions (
  id uuid primary key default gen_random_uuid(),
  lot_id uuid not null references app.product_lots(id),
  version integer not null,
  supply_mode text not null check (supply_mode in ('STOCKED','ON_DEMAND')),
  lead_time_days integer check (lead_time_days between 1 and 365),
  changed_by text not null references better_auth."user"(id),
  created_at timestamptz not null default now(),
  unique (lot_id,version)
);
alter table app.listing_supply_versions enable row level security;
grant select,insert on app.listing_supply_versions to vt_api;
create policy listing_supply_versions_read on app.listing_supply_versions for select to vt_api
  using (exists (select 1 from app.product_lots l where l.id=lot_id and app.actor_member(l.seller_business_id)));
create policy listing_supply_versions_create on app.listing_supply_versions for insert to vt_api
  with check (changed_by=app.actor_id() and exists (
    select 1 from app.product_lots l where l.id=lot_id and app.actor_member(l.seller_business_id)));
