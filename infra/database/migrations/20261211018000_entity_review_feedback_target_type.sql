-- Audit target IDs are text, while the entity input is a UUID. Preserve applied migration179.
-- Narrow owner feedback; never expose staff audit identities or mutable audit access.
create or replace function app.entity_review_feedback(p_kind text,p_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare subject record; last_decision record; matches_current boolean;
begin
  if p_kind='DRIVER' then
    select owner_business_id,auth_user_id,kyc_status as status into subject from app.drivers where id=p_id;
  elsif p_kind='VEHICLE' then
    select owner_business_id,null::text as auth_user_id,verification_status as status into subject from app.vehicles where id=p_id;
  else return null;
  end if;
  if not found then return null; end if;
  if not coalesce(app.platform_role() is not null or app.actor_member(subject.owner_business_id)
    or (p_kind='DRIVER' and subject.auth_user_id=app.actor_id()),false) then return null; end if;
  select action,reason,created_at into last_decision from app.platform_audit
    where target_kind=p_kind and target_id=p_id::text
      and action in ('ENTITY_VERIFICATION_APPROVE','ENTITY_VERIFICATION_REJECT')
    order by created_at desc,id desc limit 1;
  matches_current := (last_decision.action='ENTITY_VERIFICATION_REJECT' and subject.status='REJECTED')
    or (last_decision.action='ENTITY_VERIFICATION_APPROVE' and subject.status=case when p_kind='DRIVER' then 'APPROVED' else 'VERIFIED' end);
  return jsonb_build_object('status',subject.status,
    'decision',case when matches_current then case when last_decision.action='ENTITY_VERIFICATION_APPROVE' then 'APPROVE' else 'REJECT' end else null end,
    'reason',case when matches_current then last_decision.reason else null end,
    'decidedAt',case when matches_current then last_decision.created_at else null end,
    'officialVerification',false);
end $$;
revoke all on function app.entity_review_feedback(text,uuid) from public;
grant execute on function app.entity_review_feedback(text,uuid) to prayaan_api;
