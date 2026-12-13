alter table app.platform_audit add column request_hash text;

-- Owners see existing staff and may find one verified account by exact email.
-- This does not provide a directory search of customer accounts.
create function app.platform_staff_directory()
returns table(user_id text,email text,staff_role text,is_active boolean)
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
begin
  if app.platform_role() is distinct from 'PLATFORM_OWNER' then raise exception 'platform owner required'; end if;
  return query select s.auth_user_id,u.email,s.role,s.active from app.platform_staff s
    join better_auth."user" u on u.id=s.auth_user_id order by u.email limit 100;
end $$;
revoke all on function app.platform_staff_directory() from public;
grant execute on function app.platform_staff_directory() to vt_api;

create function app.platform_user_by_email(exact_email text)
returns table(user_id text,email text)
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
begin
  if app.platform_role() is distinct from 'PLATFORM_OWNER' then raise exception 'platform owner required'; end if;
  return query select u.id,u.email from better_auth."user" u
    where lower(u.email)=lower(exact_email) and u."emailVerified"=true limit 1;
end $$;
revoke all on function app.platform_user_by_email(text) from public;
grant execute on function app.platform_user_by_email(text) to vt_api;
