-- One atomic counter shared by all API instances. The budget leaves headroom
-- below Geoapify's free daily limit and reserves the maximum car-route cost.
create table app.geoapify_request_budget (
  singleton boolean primary key default true check (singleton),
  utc_day date not null default (now() at time zone 'UTC')::date,
  credits_reserved integer not null default 0 check (credits_reserved between 0 and 2500),
  second_bucket timestamptz not null default date_trunc('second', now()),
  requests_this_second integer not null default 0 check (requests_this_second between 0 and 4)
);
insert into app.geoapify_request_budget (singleton) values (true);
alter table app.geoapify_request_budget enable row level security;
grant select, update on app.geoapify_request_budget to vt_api;
create policy geoapify_budget_runtime_read on app.geoapify_request_budget
  for select to vt_api using (singleton);
create policy geoapify_budget_runtime_update on app.geoapify_request_budget
  for update to vt_api using (singleton) with check (singleton);
