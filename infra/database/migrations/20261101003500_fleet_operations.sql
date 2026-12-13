-- Fleet operations support (frontend integration requirements):
-- soft-deletion columns and transport-request rejection tracking.
-- Status columns are app-validated text; no CHECK constraints exist.

alter table app.vehicles add column archived_at timestamptz;
alter table app.drivers add column archived_at timestamptz;

alter table app.transport_requests add column rejected_at timestamptz;
alter table app.transport_requests add column rejection_reason text;
alter table app.transport_requests add column rejected_by_auth_user_id text;

comment on column app.vehicles.archived_at is 'Soft-delete marker; archived vehicles are hidden from fleet rosters and cannot be assigned.';
comment on column app.drivers.archived_at is 'Soft-deactivation marker; archived drivers are hidden from rosters, cannot be activated or assigned.';
comment on column app.transport_requests.rejection_reason is 'Carrier-provided decline reason recorded with the REJECTED status.';
