-- A worker must only finish the send/receipt attempt it claimed. A stale
-- provider response cannot revive a revoked row or replace a newer receipt.
alter table app.driver_push_deliveries add column locked_by uuid;
update app.driver_push_deliveries set locked_by=gen_random_uuid()
  where locked_at is not null;
alter table app.driver_push_deliveries add constraint driver_push_lock_pair_check
  check ((locked_at is null) = (locked_by is null));
