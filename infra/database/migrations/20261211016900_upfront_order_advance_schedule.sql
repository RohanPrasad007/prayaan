-- Existing orders retain their original 20%-goods + full-freight/charges policy.
-- Only the new, transactionally priced checkout path sets UPFRONT_20_TOTAL.
alter table app.orders add column advance_schedule text not null
  default 'LEGACY_GOODS_20_FREIGHT_FULL'
  check (advance_schedule in ('LEGACY_GOODS_20_FREIGHT_FULL','UPFRONT_20_TOTAL'));
comment on column app.orders.advance_schedule is
  'Versioned commercial schedule. Do not reinterpret historical or already-paid orders.';
