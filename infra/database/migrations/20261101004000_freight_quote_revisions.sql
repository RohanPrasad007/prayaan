-- Preserve the accepted quote history when a demo freight estimate changes.
-- A superseded estimate is no longer eligible for payment or acceptance.
alter table app.freight_estimates add column superseded_at timestamptz;
alter table app.freight_estimates add column replaces_estimate_id uuid references app.freight_estimates(id);
alter table app.freight_estimates add column revision_reason text;
alter table app.freight_estimates add column revised_by_auth_user_id text references better_auth."user"(id);
alter table app.freight_estimates add constraint freight_superseded_accepted_check
  check (superseded_at is null or accepted_at is not null);
drop index app.one_accepted_estimate_per_consignment;
create unique index one_accepted_estimate_per_consignment on app.freight_estimates (consignment_id)
  where accepted_at is not null and superseded_at is null;
create unique index one_pending_freight_revision on app.freight_estimates (replaces_estimate_id)
  where replaces_estimate_id is not null and accepted_at is null and superseded_at is null;
