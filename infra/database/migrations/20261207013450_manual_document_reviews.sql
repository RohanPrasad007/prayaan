-- Independent platform review of submitted driver and vehicle evidence.
-- This records a human decision, never issuer or government verification.
alter table app.vehicle_documents
  add column uploaded_by_auth_user_id text references better_auth."user"(id);

create function app.guard_vehicle_document_uploader() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if new.uploaded_by_auth_user_id is distinct from old.uploaded_by_auth_user_id then
    raise exception 'Vehicle document uploader is immutable' using errcode='23514';
  end if;
  return new;
end $$;
create trigger guard_vehicle_document_uploader before update on app.vehicle_documents
  for each row execute function app.guard_vehicle_document_uploader();

drop policy vehicle_documents_create on app.vehicle_documents;
create policy vehicle_documents_create on app.vehicle_documents for insert to vt_api
  with check (app.actor_member(owner_business_id)
    and (uploaded_by_auth_user_id=app.actor_id() or uploaded_by_auth_user_id is null)
    and status='UPLOAD_PENDING' and uploaded_at is null
    and reviewed_at is null and reviewed_by_auth_user_id is null);

create policy vehicle_documents_platform_read on app.vehicle_documents for select to vt_api
  using (app.platform_role() is not null);
create policy driver_kyc_assets_platform_read on app.driver_kyc_assets for select to vt_api
  using (app.platform_role() is not null);
create policy vehicles_platform_read on app.vehicles for select to vt_api
  using (app.platform_role() is not null);

create table app.manual_document_reviews (
  id uuid primary key default gen_random_uuid(),
  driver_asset_id uuid references app.driver_kyc_assets(id) on delete restrict,
  vehicle_document_id uuid references app.vehicle_documents(id) on delete restrict,
  decision text not null check (decision in ('MANUALLY_REVIEWED','REJECTED','SUSPECTED_FORGERY')),
  checks_performed text[] not null check (cardinality(checks_performed) between 1 and 12),
  reason text not null check (char_length(reason) between 5 and 1000),
  expires_on date,
  reviewer_user_id text not null references better_auth."user"(id) on delete restrict,
  created_at timestamptz not null default now(),
  check ((driver_asset_id is null) <> (vehicle_document_id is null)),
  check (decision<>'MANUALLY_REVIEWED' or expires_on is not null)
);
create index manual_driver_review_history on app.manual_document_reviews(driver_asset_id,created_at desc,id desc)
  where driver_asset_id is not null;
create index manual_vehicle_review_history on app.manual_document_reviews(vehicle_document_id,created_at desc,id desc)
  where vehicle_document_id is not null;
alter table app.manual_document_reviews enable row level security;
grant select,insert on app.manual_document_reviews to vt_api;
create policy manual_document_reviews_platform_read on app.manual_document_reviews for select to vt_api
  using (app.platform_role() is not null);
create policy manual_document_reviews_platform_create on app.manual_document_reviews for insert to vt_api
  with check (app.platform_role() is not null and reviewer_user_id=app.actor_id());
revoke update,delete on app.manual_document_reviews from vt_api;

-- Private helpers always use the latest submission and the latest staff decision.
create function app.manual_driver_documents_current(p_driver_id uuid) returns boolean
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
      and d.kyc_status='SUBMITTED' and d.auth_user_id is not null)
    and count(*)=2
    and coalesce(bool_and(status='READY' and decision='MANUALLY_REVIEWED'
      and expires_on >= (now() at time zone 'Asia/Kolkata')::date),false)
    from assessed
$$;
revoke all on function app.manual_driver_documents_current(uuid) from public;

create function app.manual_vehicle_documents_current(p_vehicle_id uuid) returns boolean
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
  ) select count(*)=4 and coalesce(bool_and(status='PENDING_REVIEW'
      and decision='MANUALLY_REVIEWED'
      and (valid_until is null or valid_until >= (now() at time zone 'Asia/Kolkata')::date)
      and expires_on >= (now() at time zone 'Asia/Kolkata')::date),false)
    from assessed
$$;
revoke all on function app.manual_vehicle_documents_current(uuid) from public;

create function app.manual_driver_ready(p_driver_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select exists (select 1 from app.drivers d where d.id=p_driver_id
    and (app.actor_driver(d.id) or app.actor_member(d.owner_business_id)))
    and app.manual_driver_documents_current(p_driver_id)
$$;
revoke all on function app.manual_driver_ready(uuid) from public;
grant execute on function app.manual_driver_ready(uuid) to vt_api;

create function app.manual_vehicle_ready(p_vehicle_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select exists (select 1 from app.vehicles v where v.id=p_vehicle_id
    and app.actor_member(v.owner_business_id))
    and app.manual_vehicle_documents_current(p_vehicle_id)
$$;
revoke all on function app.manual_vehicle_ready(uuid) from public;
grant execute on function app.manual_vehicle_ready(uuid) to vt_api;

create function app.manual_trip_documents_ready(p_trip_id uuid) returns boolean
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare assignment record;
begin
  if not app.actor_trip_ok(p_trip_id) then return false; end if;
  select a.driver_id,a.vehicle_id,t.planned_vehicle_id into assignment
    from app.driver_assignments a join app.trips t on t.id=a.trip_id
    where a.trip_id=p_trip_id and a.status in ('PENDING_ACK','ACKNOWLEDGED')
    order by a.created_at desc,a.id desc limit 1;
  if not found or (assignment.planned_vehicle_id is not null
      and assignment.planned_vehicle_id<>assignment.vehicle_id) then return false; end if;
  return app.manual_driver_documents_current(assignment.driver_id)
    and app.manual_vehicle_documents_current(assignment.vehicle_id);
end $$;
revoke all on function app.manual_trip_documents_ready(uuid) from public;
grant execute on function app.manual_trip_documents_ready(uuid) to vt_api;
