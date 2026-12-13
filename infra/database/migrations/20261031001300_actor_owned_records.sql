-- User-owned infrastructure records do not need the permissive baseline.
drop policy baseline_api_access on app.notifications;
create policy notifications_recipient on app.notifications for select to vt_api
  using (auth_user_id = nullif(current_setting('app.actor_user_id', true), ''));

drop policy baseline_api_access on app.idempotency_records;
create policy idempotency_actor on app.idempotency_records to vt_api
  using (actor_user_id = nullif(current_setting('app.actor_user_id', true), ''))
  with check (actor_user_id = nullif(current_setting('app.actor_user_id', true), ''));

drop policy baseline_api_access on app.business_memberships;
create policy memberships_self_read on app.business_memberships for select to vt_api
  using (auth_user_id = nullif(current_setting('app.actor_user_id', true), ''));
create policy memberships_owner_creation on app.business_memberships for insert to vt_api
  with check (
    auth_user_id = nullif(current_setting('app.actor_user_id', true), '')
    and role = 'OWNER'
    and exists (select 1 from app.businesses b where b.id=business_id and b.created_by=auth_user_id)
  );
