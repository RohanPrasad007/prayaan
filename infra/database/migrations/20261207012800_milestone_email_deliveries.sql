-- Mail is queued only from committed business events. SMTP acceptance is
-- recorded separately from inbox delivery, which SMTP cannot establish.
create table app.milestone_email_deliveries (
  id bigint generated always as identity primary key,
  outbox_event_id uuid not null references app.outbox_events(id) on delete restrict,
  consignment_id uuid not null references app.consignments(id) on delete restrict,
  recipient_user_id text not null references better_auth."user"(id) on delete restrict,
  recipient_business_id uuid not null references app.businesses(id) on delete restrict,
  milestone text not null check (milestone in
    ('ORDER_CONFIRMED','LOAD_RECORDED','IN_TRANSIT','DELIVERED','E_POD_AVAILABLE')),
  available_at timestamptz not null default now(),
  attempts integer not null default 0 check (attempts >= 0),
  accepted_at timestamptz,
  dead_lettered_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (outbox_event_id,consignment_id,recipient_user_id,recipient_business_id)
);
create index milestone_email_pending_idx on app.milestone_email_deliveries
  (available_at,id) where accepted_at is null and dead_lettered_at is null;
alter table app.milestone_email_deliveries enable row level security;
-- Only the trusted worker's owner connection may read recipient addresses or
-- write delivery state. API sessions have no table grants or RLS policy.
