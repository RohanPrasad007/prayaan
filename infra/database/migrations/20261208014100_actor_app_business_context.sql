-- An actor may inspect only their own membership context, including an
-- inactive business, so a suspended account is not misreported as onboarding.
create function app.actor_app_business_memberships()
returns table (
  id uuid,
  name text,
  kind text,
  business_status text,
  membership_status text,
  capabilities text[]
)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select b.id,b.name,b.kind,b.status,m.status,
    coalesce(array_agg(c.capability) filter
      (where c.capability is not null and c.status='ACTIVE'),'{}')
  from app.business_memberships m join app.businesses b on b.id=m.business_id
  left join app.business_capabilities c on c.business_id=b.id
  where m.auth_user_id=app.actor_id()
  group by b.id,m.status
$$;
revoke all on function app.actor_app_business_memberships() from public;
grant execute on function app.actor_app_business_memberships() to vt_api;
