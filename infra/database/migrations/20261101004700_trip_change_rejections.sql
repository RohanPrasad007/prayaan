-- An affected business can explicitly refuse a mid-trip replacement.
alter table app.trip_change_approvals drop constraint trip_change_approvals_status_check;
alter table app.trip_change_approvals add constraint trip_change_approvals_status_check
  check (status in ('PENDING','APPROVED','REJECTED','SUPERSEDED'));
alter table app.trip_change_approvals add column rejected_at timestamptz;
alter table app.trip_change_approvals add column rejected_by_auth_user_id text references better_auth."user"(id);
alter table app.trip_change_approvals add column rejection_reason text;
alter table app.trip_change_approvals add constraint trip_change_approval_rejection_check
  check ((status='REJECTED' and rejected_at is not null and rejected_by_auth_user_id is not null
           and rejection_reason is not null and length(rejection_reason) between 10 and 500)
    or (status<>'REJECTED' and rejected_at is null and rejected_by_auth_user_id is null
           and rejection_reason is null));
grant update (rejected_at,rejected_by_auth_user_id,rejection_reason)
  on app.trip_change_approvals to vt_api;
