-- Shared idempotency (master plan §v9.3 / idempotency rules): a claimed key
-- stores the captured success response so retries replay the original answer
-- instead of re-executing the business effect.
alter table app.idempotency_records add column http_status integer;
alter table app.idempotency_records add column response_body jsonb;
-- The middleware claims a key before the handler creates its resource.
alter table app.idempotency_records alter column resource_id drop not null;
