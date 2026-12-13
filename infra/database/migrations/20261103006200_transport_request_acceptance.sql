-- Acceptance reserves a confirmed request before the seller declares cargo
-- ready. Trip planning still requires the seller's explicit READY declaration.
alter table app.transport_requests drop constraint transport_requests_status_check;
alter table app.transport_requests add constraint transport_requests_status_check
  check (status in ('OPEN','ACCEPTED','ASSIGNED','CANCELLED','REJECTED'));
alter table app.transport_requests add column accepted_at timestamptz;
alter table app.transport_requests add column accepted_by_auth_user_id text references better_auth."user"(id);
alter table app.transport_requests add constraint transport_request_acceptance_pair_check
  check ((accepted_at is null) = (accepted_by_auth_user_id is null)
    and (status <> 'ACCEPTED' or accepted_at is not null));
