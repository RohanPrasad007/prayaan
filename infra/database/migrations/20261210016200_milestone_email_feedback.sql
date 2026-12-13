-- Keep SMTP acceptance distinct from a later hard bounce. The private worker
-- ledger remains inaccessible to API sessions; only the owner connection may
-- record operator/provider feedback.
alter table app.milestone_email_deliveries
  add column provider_message_id text,
  add column sent_to_email text,
  add column bounced_at timestamptz,
  add column bounce_code text,
  add column bounce_evidence_ref text;

create unique index milestone_email_provider_message_idx
  on app.milestone_email_deliveries (provider_message_id)
  where provider_message_id is not null;

create index milestone_email_hard_bounce_address_idx
  on app.milestone_email_deliveries (lower(sent_to_email))
  where bounced_at is not null;

alter table app.milestone_email_deliveries
  add constraint milestone_email_bounce_after_acceptance
  check (bounced_at is null or accepted_at is not null),
  add constraint milestone_email_bounce_code_shape
  check (bounce_code is null or bounce_code ~ '^5[0-9][0-9]$');
