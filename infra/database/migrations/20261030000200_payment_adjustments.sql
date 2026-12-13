-- Payment adjustments (master plan §8.5 / §J): recorded when an unloaded
-- consignment is cancelled and the aggregate order total and 20% advance
-- requirement are recalculated. Demo only — no real refund or collection.
create table app.order_payment_adjustments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references app.orders(id),
  order_payment_record_id uuid references app.order_payment_records(id),
  adjustment_type text not null check (adjustment_type in ('REVISED_ADVANCE_DUE','SIMULATED_REFUND','ADDITIONAL_AMOUNT_DUE')),
  amount_minor bigint not null check (amount_minor >= 0),
  reason text not null,
  related_consignment_id uuid references app.consignments(id),
  demo boolean not null default true check (demo),
  created_at timestamptz not null default now()
);
create index order_payment_adjustments_order_idx on app.order_payment_adjustments (order_id, created_at desc);
