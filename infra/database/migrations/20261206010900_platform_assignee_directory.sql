-- Operators need a bounded list of active colleagues for case assignment.
create function app.platform_assignees()
returns table(user_id text,display_name text)
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
begin
  if app.platform_role() is null then raise exception 'platform staff required'; end if;
  return query select s.auth_user_id,u.name from app.platform_staff s
    join better_auth."user" u on u.id=s.auth_user_id
    where s.active order by u.name,s.auth_user_id limit 100;
end $$;
revoke all on function app.platform_assignees() from public;
grant execute on function app.platform_assignees() to vt_api;
