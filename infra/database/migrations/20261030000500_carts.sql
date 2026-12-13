-- Buyer carts are drafts. Inventory and prices are checked again when an order is placed.
create table app.carts (
  id uuid primary key default gen_random_uuid(),
  buyer_business_id uuid not null references app.businesses(id),
  auth_user_id text not null references better_auth."user"(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (buyer_business_id, auth_user_id)
);
create table app.cart_items (
  cart_id uuid not null references app.carts(id) on delete cascade,
  lot_id uuid not null references app.product_lots(id),
  quantity numeric(18,4) not null check (quantity > 0),
  added_at timestamptz not null default now(),
  primary key (cart_id, lot_id)
);
create index cart_items_lot_idx on app.cart_items (lot_id);
