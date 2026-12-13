-- The application currently uses a server-side Postgres connection. Supabase
-- Data API roles must have no direct access to private app or Better Auth data.
revoke all on schema app, better_auth from public, anon, authenticated, service_role;
revoke all on all tables in schema app, better_auth from public, anon, authenticated, service_role;
revoke all on all sequences in schema app, better_auth from public, anon, authenticated, service_role;

alter default privileges for role postgres in schema app, better_auth
  revoke all on tables from public, anon, authenticated, service_role;
alter default privileges for role postgres in schema app, better_auth
  revoke all on sequences from public, anon, authenticated, service_role;

-- Default deny for any future non-bypass role that is intentionally granted
-- table privileges. Tenant policies and a non-bypass API role remain separate work.
do $$
declare target record;
begin
  for target in
    select n.nspname,c.relname from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname in ('app','better_auth') and c.relkind in ('r','p')
  loop
    execute format('alter table %I.%I enable row level security',target.nspname,target.relname);
  end loop;
end $$;
