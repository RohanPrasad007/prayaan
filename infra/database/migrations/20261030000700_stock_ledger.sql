-- Current balances from earlier deployments become explicitly labelled opening snapshots.
-- Future stock changes append an entry in the same transaction as the balance update.
create table app.stock_ledger (
  id uuid primary key default gen_random_uuid(),
  lot_id uuid not null references app.product_lots(id),
  event_kind text not null check (event_kind in ('OPENING_SNAPSHOT','LOT_CREATED','SELLER_ADJUSTMENT','ORDER_RESERVED','CONSIGNMENT_CANCELLED')),
  delta_qty numeric(18,4) not null,
  balance_qty numeric(18,4) not null check (balance_qty >= 0),
  actor_user_id text references better_auth."user"(id),
  order_id uuid references app.orders(id),
  consignment_id uuid references app.consignments(id),
  occurred_at timestamptz not null default now()
);
create index stock_ledger_lot_idx on app.stock_ledger (lot_id,occurred_at desc,id desc);
insert into app.stock_ledger (lot_id,event_kind,delta_qty,balance_qty)
select id,'OPENING_SNAPSHOT',available_qty,available_qty from app.product_lots;
