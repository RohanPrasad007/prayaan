-- Dedicated runtime role (master plan §6.8.4 / migration set db-020).
-- The API connects as vt_api — a non-owner, non-BYPASSRLS role — so
-- ordinary requests are subject to row-level security instead of riding the
-- owner connection. The password is set out of band by
-- `pnpm --filter @vt/api set-runtime-password`; until then the role
-- cannot log in, which keeps a fresh database fail-closed.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'vt_api') then
    create role vt_api login;
  end if;
end $$;

-- Application schema: full DML, because every API query runs through it.
grant usage on schema app to vt_api;
grant select, insert, update, delete on all tables in schema app to vt_api;
grant usage, select on all sequences in schema app to vt_api;
alter default privileges for role postgres in schema app
  grant select, insert, update, delete on tables to vt_api;
alter default privileges for role postgres in schema app
  grant usage, select on sequences to vt_api;

-- Better Auth schema: read-only. All auth reads/writes stay on the owner
-- connection (authPool); the runtime role only needs SELECT for the foreign
-- keys from app tables into better_auth."user" and for the phone provisioning
-- check. The Data API roles (anon/authenticated/service_role) have no access
-- to either schema at all — see migration 0900.
grant usage on schema better_auth to vt_api;
grant select on all tables in schema better_auth to vt_api;
alter default privileges for role postgres in schema better_auth
  grant select on tables to vt_api;

-- RLS is enabled on every private table (migration 0900) and an enabled table
-- with zero policies fails closed for non-owners. Publish an explicit
-- baseline so the catalog shows the real current state: access through this
-- role is constrained by grants only, and tenant policies derived from the
-- access matrix (plan §6.8.6) tighten these table by table in later
-- migrations. Express authorization remains the enforcement boundary until
-- the Better Auth actor-context bridge lands (plan §6.8.4).
do $$
declare target record;
begin
  for target in
    select n.nspname, c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('app', 'better_auth')
      and c.relkind in ('r', 'p')
      and c.relrowsecurity
      and not exists (
        select 1 from pg_policies p
        where p.schemaname = n.nspname and p.tablename = c.relname)
  loop
    execute format(
      'create policy %I on %I.%I as permissive using (true) with check (true)',
      'baseline_api_access', target.nspname, target.relname);
  end loop;
end $$;
