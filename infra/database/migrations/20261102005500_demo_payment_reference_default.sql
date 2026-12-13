-- Keep older deployed API versions able to insert demo payments during rollout.
alter table app.order_payment_records
  alter column transaction_reference set default 'DEMO-PAY-' || gen_random_uuid()::text;
