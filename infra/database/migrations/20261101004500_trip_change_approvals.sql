-- Material mid-trip driver or truck changes require affected business approval.
create table app.trip_change_approvals (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id),
  assignment_id uuid not null references app.driver_assignments(id),
  business_id uuid not null references app.businesses(id),
  status text not null default 'PENDING' check (status in ('PENDING','APPROVED','SUPERSEDED')),
  reason text not null check (length(reason) between 3 and 500),
  requested_at timestamptz not null default now(),
  approved_at timestamptz,
  approved_by_auth_user_id text references better_auth."user"(id),
  unique (assignment_id,business_id),
  check ((status='APPROVED' and approved_at is not null and approved_by_auth_user_id is not null)
    or (status<>'APPROVED' and approved_at is null and approved_by_auth_user_id is null))
);
create index trip_change_approvals_pending on app.trip_change_approvals (trip_id,assignment_id)
  where status='PENDING';
alter table app.trip_change_approvals enable row level security;
create policy trip_change_approvals_read on app.trip_change_approvals for select to vt_api
  using (app.actor_trip_ok(trip_id));
create policy trip_change_approvals_create on app.trip_change_approvals for insert to vt_api
  with check (app.actor_trip_owner(trip_id) and exists (
    select 1 from app.driver_assignments a where a.id=assignment_id and a.trip_id=trip_id));
create policy trip_change_approvals_update on app.trip_change_approvals for update to vt_api
  using (app.actor_trip_owner(trip_id) or app.actor_member(business_id))
  with check (app.actor_trip_owner(trip_id) or app.actor_member(business_id));
revoke delete on app.trip_change_approvals from vt_api;
revoke update on app.trip_change_approvals from vt_api;
grant update (status,approved_at,approved_by_auth_user_id) on app.trip_change_approvals to vt_api;
