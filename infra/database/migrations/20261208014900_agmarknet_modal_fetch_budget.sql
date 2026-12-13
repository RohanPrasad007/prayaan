-- One India-calendar-day fetch budget shared by every API instance.
create table app.agmarknet_modal_fetch_budget (
  day date primary key,
  requests integer not null check (requests between 1 and 10000)
);
alter table app.agmarknet_modal_fetch_budget enable row level security;
grant select, insert, update on app.agmarknet_modal_fetch_budget to vt_api;
create policy agmarknet_modal_budget_read on app.agmarknet_modal_fetch_budget
  for select to vt_api using (true);
create policy agmarknet_modal_budget_insert on app.agmarknet_modal_fetch_budget
  for insert to vt_api with check (true);
create policy agmarknet_modal_budget_update on app.agmarknet_modal_fetch_budget
  for update to vt_api using (true) with check (true);
