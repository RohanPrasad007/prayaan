-- Supabase deployments may have broader pre-existing default table grants.
-- Restrict matching tables explicitly; preserve the business-scoped RLS rules.
revoke all on app.pool_match_attempts,app.pool_match_invitations from public,prayaan_api;
grant select on app.pool_match_attempts to prayaan_api;
grant select,insert,update on app.pool_match_invitations to prayaan_api;
do $$
declare role_name text;
begin
 foreach role_name in array array['anon','authenticated'] loop
  if exists(select 1 from pg_roles where rolname=role_name) then
   execute format('revoke all on app.pool_match_attempts,app.pool_match_invitations from %I',role_name);
  end if;
 end loop;
end $$;
