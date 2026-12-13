-- Stable audit reference for simulated payments. This is not a bank or escrow ID.
alter table app.order_payment_records add column transaction_reference text;
update app.order_payment_records
set transaction_reference = 'DEMO-PAY-' || id::text;
alter table app.order_payment_records alter column transaction_reference set not null;
create unique index order_payment_records_transaction_reference_uq
  on app.order_payment_records (transaction_reference);
