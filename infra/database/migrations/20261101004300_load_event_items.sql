-- Preserve per-order-line quantities at loading and unloading. The underlying
-- commercial order lines stay immutable; a variance is an operational record.
create table app.load_event_items (
  id uuid primary key default gen_random_uuid(),
  load_event_id uuid not null references app.load_events(id),
  order_item_id uuid not null references app.order_items(id),
  planned_quantity numeric(18,4) not null check (planned_quantity > 0),
  actual_quantity numeric(18,4) not null check (actual_quantity >= 0),
  created_at timestamptz not null default now(),
  unique (load_event_id,order_item_id)
);
create index load_event_items_order_item on app.load_event_items (order_item_id);
alter table app.load_event_items enable row level security;
create policy load_event_items_read on app.load_event_items for select to vt_api
  using (exists (select 1 from app.load_events e
    where e.id=load_event_id and app.actor_trip_ok(e.trip_id)));
create policy load_event_items_create on app.load_event_items for insert to vt_api
  with check (exists (select 1 from app.load_events e
    where e.id=load_event_id and app.actor_driver(e.driver_id)));
