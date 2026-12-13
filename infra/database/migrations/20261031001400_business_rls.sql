-- Active business identity/capability summaries are needed for catalogue and
-- transport discovery. Creation is limited to the verified actor's business.
drop policy baseline_api_access on app.businesses;
create policy businesses_read on app.businesses for select to vt_api
  using (status='ACTIVE' or created_by=nullif(current_setting('app.actor_user_id',true),''));
create policy businesses_create on app.businesses for insert to vt_api
  with check (created_by=nullif(current_setting('app.actor_user_id',true),''));

drop policy baseline_api_access on app.business_capabilities;
create policy business_capabilities_read on app.business_capabilities for select to vt_api
  using (status='ACTIVE');
create policy business_capabilities_create on app.business_capabilities for insert to vt_api
  with check (exists (
    select 1 from app.businesses b where b.id=business_id
      and b.created_by=nullif(current_setting('app.actor_user_id',true),'')
  ));
