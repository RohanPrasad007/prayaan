create or replace function app.set_platform_staff(target_user_id text,new_role text,enabled boolean)
returns void language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
  if app.platform_role() is distinct from 'PLATFORM_OWNER' then raise exception 'platform owner required'; end if;
  if new_role not in ('PLATFORM_OWNER','SUPPORT_OPERATOR') then raise exception 'invalid platform role'; end if;
  if not exists (select 1 from better_auth."user" where id=target_user_id and "emailVerified"=true)
    then raise exception 'verified user not found'; end if;
  perform pg_advisory_xact_lock(71824001);
  if target_user_id=app.actor_id() and (not enabled or new_role<>'PLATFORM_OWNER') and
    (select count(*) from app.platform_staff where active and role='PLATFORM_OWNER') <= 1
    then raise exception 'cannot revoke last platform owner'; end if;
  insert into app.platform_staff(auth_user_id,role,active,granted_by)
    values(target_user_id,new_role,enabled,app.actor_id())
    on conflict(auth_user_id) do update set role=excluded.role,active=excluded.active,
      granted_by=excluded.granted_by,updated_at=now();
end $$;
