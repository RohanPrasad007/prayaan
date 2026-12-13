-- Providers can report a permanent enhanced status without a numeric SMTP
-- response, for example 5.1.2 for an invalid destination domain.
alter table app.milestone_email_deliveries
  drop constraint milestone_email_bounce_code_shape,
  add constraint milestone_email_bounce_code_shape
  check (bounce_code is null or bounce_code ~ '^(5[0-9][0-9]|5\.[0-9]\.[0-9])$');
