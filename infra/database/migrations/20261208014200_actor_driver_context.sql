-- A driver must see their enrolled identity even while the employing fleet
-- is suspended; otherwise the API would misreport a new invitation.
create function app.actor_driver_context(session_id text)
returns table (
  id uuid,
  full_name text,
  status text,
  kyc_status text,
  fleet_name text,
  fleet_status text,
  session_bound boolean
)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select d.id,d.full_name,d.status,d.kyc_status,b.name,b.status,
    exists (select 1 from app.driver_sessions s where s.driver_id=d.id
      and s.auth_session_id=$1 and s.active and s.revoked_at is null)
  from app.drivers d join app.businesses b on b.id=d.owner_business_id
  where d.auth_user_id=app.actor_id()
$$;
revoke all on function app.actor_driver_context(text) from public;
grant execute on function app.actor_driver_context(text) to vt_api;
