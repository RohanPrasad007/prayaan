-- Entity approval belongs to independent platform staff. Document reviews remain
-- separate and must still be current before a verified entity is dispatch-ready.
alter table app.drivers add column verification_revision integer not null default 0;
alter table app.vehicles add column verification_revision integer not null default 0;
alter table app.vehicles drop constraint vehicles_verification_status_check;
alter table app.vehicles add constraint vehicles_verification_status_check
  check (verification_status in ('UNVERIFIED','PENDING','VERIFIED','DEMO','MANUAL_REVIEW','REJECTED'));

create policy drivers_platform_verification_update on app.drivers for update to vt_api
  using (app.platform_role() is not null) with check (app.platform_role() is not null);
create policy vehicles_platform_verification_update on app.vehicles for update to vt_api
  using (app.platform_role() is not null) with check (app.platform_role() is not null);

create function app.guard_platform_entity_verification() returns trigger
language plpgsql security invoker set search_path=pg_catalog,pg_temp as $$
declare previous text; desired text;
begin
  desired := to_jsonb(new)->>tg_argv[0];
  previous := case when tg_op='UPDATE' then to_jsonb(old)->>tg_argv[0] else null end;
  if current_user='vt_api' and desired is distinct from previous
    and desired in ('APPROVED','VERIFIED','REJECTED','DEMO') and app.platform_role() is null then
    raise exception 'Platform Admin verification required' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function app.guard_platform_entity_verification() from public;
create trigger drivers_platform_verification_guard before insert or update on app.drivers
  for each row execute function app.guard_platform_entity_verification('kyc_status');
create trigger vehicles_platform_verification_guard before insert or update on app.vehicles
  for each row execute function app.guard_platform_entity_verification('verification_status');

-- Every new/replaced submission revokes prior entity approval. Parent-row updates
-- serialize against the Admin decision; a concurrent upload can never retain it.
create function app.invalidate_entity_verification() returns trigger
language plpgsql security invoker set search_path=pg_catalog,pg_temp as $$
begin
  if current_user <> 'vt_api' then return new; end if;
  if tg_table_name='driver_kyc_assets' then
    update app.drivers set kyc_status=case when new.submitted_at is null then 'PENDING' else 'SUBMITTED' end,
      verification_revision=verification_revision+1 where id=new.driver_id;
  elsif tg_table_name='vehicle_documents' then
    update app.vehicles set verification_status='PENDING',verification_revision=verification_revision+1 where id=new.vehicle_id;
  elsif new.driver_asset_id is not null then
    update app.drivers set kyc_status=case when new.decision='MANUALLY_REVIEWED' then kyc_status else 'REJECTED' end,
      verification_revision=verification_revision+1
      where id=(select driver_id from app.driver_kyc_assets where id=new.driver_asset_id);
  else
    update app.vehicles set verification_status=case when new.decision='MANUALLY_REVIEWED' then verification_status else 'REJECTED' end,
      verification_revision=verification_revision+1
      where id=(select vehicle_id from app.vehicle_documents where id=new.vehicle_document_id);
  end if;
  return new;
end $$;
revoke all on function app.invalidate_entity_verification() from public;
create trigger driver_submission_invalidates_verification after insert or update of status,submitted_at on app.driver_kyc_assets
  for each row execute function app.invalidate_entity_verification();
create trigger vehicle_submission_invalidates_verification after insert or update of status,uploaded_at on app.vehicle_documents
  for each row execute function app.invalidate_entity_verification();
create trigger manual_review_invalidates_verification after insert on app.manual_document_reviews
  for each row execute function app.invalidate_entity_verification();
create or replace function app.manual_driver_documents_current(p_driver_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  with latest as (
    select distinct on (a.document_type) a.id,a.document_type,a.status
    from app.driver_kyc_assets a
    where a.driver_id=p_driver_id and a.submitted_at is not null
      and a.document_type in ('AADHAAR_FRONT','DRIVING_LICENSE')
    order by a.document_type,a.submitted_at desc,a.id desc
  ), assessed as (
    select a.*,r.decision,r.expires_on from latest a
    left join lateral (
      select decision,expires_on from app.manual_document_reviews
      where driver_asset_id=a.id order by created_at desc,id desc limit 1
    ) r on true
  ) select exists (select 1 from app.drivers d where d.id=p_driver_id
      and d.kyc_status='APPROVED' and d.auth_user_id is not null)
    and count(*)=2
    and coalesce(bool_and(status='READY' and decision='MANUALLY_REVIEWED'
      and expires_on >= (now() at time zone 'Asia/Kolkata')::date),false)
    from assessed
$$;
revoke all on function app.manual_driver_documents_current(uuid) from public;

create or replace function app.manual_vehicle_documents_current(p_vehicle_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  with latest as (
    select distinct on (v.document_type) v.id,v.document_type,v.status,v.valid_until
    from app.vehicle_documents v
    where v.vehicle_id=p_vehicle_id and v.document_type in
      ('REGISTRATION_CERTIFICATE','FITNESS_CERTIFICATE','INSURANCE_POLICY','POLLUTION_UNDER_CONTROL')
    order by v.document_type,v.created_at desc,v.id desc
  ), assessed as (
    select v.*,r.decision,r.expires_on from latest v
    left join lateral (
      select decision,expires_on from app.manual_document_reviews
      where vehicle_document_id=v.id order by created_at desc,id desc limit 1
    ) r on true
  ) select exists(select 1 from app.vehicles where id=p_vehicle_id and verification_status='VERIFIED') and count(*)=4 and coalesce(bool_and(status='PENDING_REVIEW'
      and decision='MANUALLY_REVIEWED'
      and (valid_until is null or valid_until >= (now() at time zone 'Asia/Kolkata')::date)
      and expires_on >= (now() at time zone 'Asia/Kolkata')::date),false)
    from assessed
$$;
revoke all on function app.manual_vehicle_documents_current(uuid) from public;


