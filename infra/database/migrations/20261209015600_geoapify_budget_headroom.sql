-- Approved pilot limit: leave 100 credits below the 3,000-credit free allowance.
-- Preserve all usage, the UTC day and rate-limit counters; never reset them.
alter table app.geoapify_request_budget
  drop constraint geoapify_request_budget_credits_reserved_check;
alter table app.geoapify_request_budget
  add constraint geoapify_request_budget_credits_reserved_check
  check (credits_reserved between 0 and 2900);
