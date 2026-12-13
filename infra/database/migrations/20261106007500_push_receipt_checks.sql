-- Sending attempts and receipt polls have different retry budgets. A ticket
-- accepted on the fifth send must still be eligible for receipt checks.
alter table app.driver_push_deliveries
  add column receipt_checks integer not null default 0 check (receipt_checks >= 0);
