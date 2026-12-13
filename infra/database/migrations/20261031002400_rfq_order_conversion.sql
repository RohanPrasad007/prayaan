-- An RFQ item may target a published listing. Generic requests without a lot
-- can still receive bids, but require a separately agreed fulfilment path.
alter table app.rfq_items add column lot_id uuid references app.product_lots(id);
create index rfq_items_lot_idx on app.rfq_items (lot_id) where lot_id is not null;

-- The source links make the accepted terms auditable and prevent two orders
-- from being created for the same awarded RFQ with different idempotency keys.
alter table app.orders add column rfq_id uuid references app.rfqs(id);
alter table app.orders add column rfq_bid_id uuid references app.rfq_bids(id);
create unique index orders_rfq_unique on app.orders (rfq_id) where rfq_id is not null;
alter table app.order_items add column rfq_bid_item_id uuid references app.rfq_bid_items(id);
create unique index order_items_rfq_bid_item_unique on app.order_items (rfq_bid_item_id)
  where rfq_bid_item_id is not null;
