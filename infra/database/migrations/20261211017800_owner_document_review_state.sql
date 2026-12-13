-- Owner-facing projection only. Do not grant owners access to staff history,
-- reviewer identities or checks. The decision reason is explicitly owner-visible.
create function app.document_review_state(p_kind text, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare doc record; review record; parent_id uuid; parent_status text;
  business_id uuid; current_id uuid; today date := (now() at time zone 'Asia/Kolkata')::date;
  required_types text[]; blockers text[]; ready boolean;
begin
  if p_kind='VEHICLE_DOCUMENT' then
    select d.id,d.vehicle_id as subject_id,d.document_type,d.status,d.uploaded_at,d.valid_until,d.created_at,
      v.owner_business_id,v.verification_status as approval,null::text as driver_actor
      into doc from app.vehicle_documents d join app.vehicles v on v.id=d.vehicle_id where d.id=p_id;
    required_types := array['REGISTRATION_CERTIFICATE','FITNESS_CERTIFICATE','INSURANCE_POLICY','POLLUTION_UNDER_CONTROL'];
  elsif p_kind='DRIVER_ASSET' then
    select a.id,a.driver_id as subject_id,a.document_type,a.status,a.submitted_at as uploaded_at,
      null::date as valid_until,a.created_at,d.owner_business_id,d.kyc_status as approval,d.auth_user_id as driver_actor
      into doc from app.driver_kyc_assets a join app.drivers d on d.id=a.driver_id where a.id=p_id;
    required_types := array['AADHAAR_FRONT','DRIVING_LICENSE'];
  else return null;
  end if;
  if not found then return null; end if;
  if not coalesce((app.platform_role() is not null or app.actor_member(doc.owner_business_id)
    or (p_kind='DRIVER_ASSET' and doc.driver_actor=app.actor_id())),false) then return null; end if;
  parent_id := doc.subject_id; parent_status := doc.approval; business_id := doc.owner_business_id;
  select decision,reason,expires_on,created_at into review from app.manual_document_reviews
    where (p_kind='VEHICLE_DOCUMENT' and vehicle_document_id=p_id)
       or (p_kind='DRIVER_ASSET' and driver_asset_id=p_id)
    order by created_at desc,id desc limit 1;
  -- Match the entity-approval read: a replacement intent must not inherit an old pass.
  with submissions as (
    select id,document_type,status,uploaded_at,valid_until,created_at as ordered_at
      from app.vehicle_documents where p_kind='VEHICLE_DOCUMENT' and vehicle_id=parent_id
    union all
    select id,document_type,status,submitted_at,null::date,coalesce(submitted_at,created_at)
      from app.driver_kyc_assets where p_kind='DRIVER_ASSET' and driver_id=parent_id
  ), latest as (
    select distinct on (document_type) * from submissions order by document_type,ordered_at desc,id desc
  ), assessed as (
    select t.type,d.*,r.decision,r.expires_on from unnest(required_types) t(type)
    left join latest d on d.document_type=t.type left join lateral (
      select decision,expires_on from app.manual_document_reviews r
      where (p_kind='VEHICLE_DOCUMENT' and r.vehicle_document_id=d.id)
         or (p_kind='DRIVER_ASSET' and r.driver_asset_id=d.id)
      order by r.created_at desc,r.id desc limit 1
    ) r on true
  ) select coalesce(array_agg(type || ': ' || case
      when id is null or uploaded_at is null or status<>case when p_kind='VEHICLE_DOCUMENT' then 'PENDING_REVIEW' else 'READY' end then 'submitted evidence required'
      when decision='SUSPECTED_FORGERY' then 'suspected forgery; independent Admin resolution required'
      when decision='REJECTED' then 'rejected; upload replacement'
      when expires_on < today or valid_until < today then 'expired; current review and document required'
      else 'independent manual review required' end order by type)
    filter (where id is null or uploaded_at is null or status<>case when p_kind='VEHICLE_DOCUMENT' then 'PENDING_REVIEW' else 'READY' end
      or decision is distinct from 'MANUALLY_REVIEWED' or expires_on is null or expires_on<today or valid_until<today),array[]::text[])
    into blockers from assessed;
  if p_kind='VEHICLE_DOCUMENT' then
    select id into current_id from app.vehicle_documents where vehicle_id=parent_id and document_type=doc.document_type order by created_at desc,id desc limit 1;
    ready := app.manual_vehicle_documents_current(parent_id);
  else
    select id into current_id from app.driver_kyc_assets where driver_id=parent_id and document_type=doc.document_type order by coalesce(submitted_at,created_at) desc,id desc limit 1;
    ready := app.manual_driver_documents_current(parent_id);
  end if;
  if parent_status not in ('APPROVED','VERIFIED') then blockers := array_append(blockers,'Independent Admin entity approval required'); end if;
  return jsonb_build_object('submissionStatus',doc.status,'isLatestSubmission',p_id=current_id,
    'manualReview',case when review.decision is null then null else jsonb_build_object(
      'decision',review.decision,'reason',review.reason,'reviewedAt',review.created_at,
      'expiresOn',review.expires_on,'expired',coalesce(review.expires_on<today or doc.valid_until<today,false)) end,
    'entityApproval',jsonb_build_object('status',parent_status,'documentsCurrent',cardinality(blockers)=0 or
      (cardinality(blockers)=1 and blockers[1]='Independent Admin entity approval required'),
      'ready',ready and cardinality(blockers)=0,'blockers',blockers),'officialVerification',false);
end $$;
revoke all on function app.document_review_state(text,uuid) from public;
grant execute on function app.document_review_state(text,uuid) to prayaan_api;
