-- Forward-only bridge. Old app instances and runners remain usable. No login
-- password, object deletion, bucket move or worker scheduling occurs here.
create role prayaan_api nologin nosuperuser nocreatedb nocreaterole
  noreplication nobypassrls;

-- Match existing grants exactly, including restricted column UPDATE grants.
-- GRANT ALL ON ALL TABLES would silently widen the runtime API's privileges.
do $$
declare item record; old_role oid := 'vt_api'::regrole;
begin
  for item in
    select n.nspname,a.privilege_type from pg_namespace n
    cross join lateral aclexplode(n.nspacl) a where a.grantee=old_role
  loop
    execute format('grant %s on schema %I to prayaan_api',item.privilege_type,item.nspname);
  end loop;
  for item in
    select n.nspname,c.relname,c.relkind,a.privilege_type
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
    cross join lateral aclexplode(c.relacl) a
    where a.grantee=old_role and c.relkind in ('r','p','v','m','f','S')
  loop
    execute format('grant %s on %s %I.%I to prayaan_api',item.privilege_type,
      case when item.relkind='S' then 'sequence' else 'table' end,item.nspname,item.relname);
  end loop;
  for item in
    select n.nspname,c.relname,col.attname,a.privilege_type
    from pg_attribute col join pg_class c on c.oid=col.attrelid
    join pg_namespace n on n.oid=c.relnamespace
    cross join lateral aclexplode(col.attacl) a
    where a.grantee=old_role and col.attnum>0 and not col.attisdropped
  loop
    execute format('grant %s (%I) on table %I.%I to prayaan_api',item.privilege_type,item.attname,item.nspname,item.relname);
  end loop;
  for item in
    select p.oid::regprocedure as signature,a.privilege_type
    from pg_proc p cross join lateral aclexplode(p.proacl) a where a.grantee=old_role
  loop
    execute format('grant %s on function %s to prayaan_api',item.privilege_type,item.signature);
  end loop;
  for item in
    select t.oid::regtype as signature,a.privilege_type
    from pg_type t cross join lateral aclexplode(t.typacl) a where a.grantee=old_role
  loop
    execute format('grant %s on type %s to prayaan_api',item.privilege_type,item.signature);
  end loop;
  for item in
    select pg_get_userbyid(d.defaclrole) as owner,n.nspname,d.defaclobjtype,a.privilege_type
    from pg_default_acl d left join pg_namespace n on n.oid=d.defaclnamespace
    cross join lateral aclexplode(d.defaclacl) a where a.grantee=old_role
  loop
    if item.defaclobjtype not in ('r','S','f','T','n') then
      raise exception 'Unexpected runtime default ACL type %',item.defaclobjtype;
    end if;
    execute format('alter default privileges for role %I %s grant %s on %s to prayaan_api',
      item.owner,case when item.nspname is null then '' else format('in schema %I',item.nspname) end,
      item.privilege_type,case item.defaclobjtype when 'r' then 'tables' when 'S' then 'sequences'
        when 'f' then 'functions' when 'T' then 'types' when 'n' then 'schemas' end);
  end loop;
  for item in select schemaname,tablename,policyname,roles from pg_policies
    where 'vt_api'=any(roles)
  loop
    execute format('alter policy %I on %I.%I to %s,prayaan_api',item.policyname,item.schemaname,item.tablename,
      (select string_agg(quote_ident(role_name),',') from unnest(item.roles) role_name));
  end loop;
end $$;

-- Preserve runtime-only trigger semantics for BOTH roles before allowing use.
-- Owner/system behavior and existing function ACLs remain unchanged.
do $$
declare item record; rewritten text;
begin
  for item in
    select p.oid,pg_get_functiondef(p.oid) as definition
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='app' and p.prosrc ~* 'current_user[[:space:]]*(=|<>|!=)[[:space:]]*''vt_api'''
  loop
    rewritten := regexp_replace(item.definition,
      'current_user[[:space:]]*(<>|!=)[[:space:]]*''vt_api''',
      'current_user not in (''vt_api'',''prayaan_api'')','gi');
    rewritten := regexp_replace(rewritten,
      'current_user[[:space:]]*=[[:space:]]*''vt_api''',
      'current_user in (''vt_api'',''prayaan_api'')','gi');
    execute rewritten;
  end loop;
  if has_schema_privilege('prayaan_api','better_auth','USAGE') then
    raise exception 'Runtime must not access Better Auth schema';
  end if;
end $$;

-- Move the existing physical ledger; its rows/checksums/timestamps do not change.
-- The invoker-security, automatically updatable old-name view lets old runners
-- still record new migrations atomically. New runners prefer the canonical table
-- and acquire BOTH advisory keys in the same old-then-new order during rollout.
create schema prayaan_meta;
revoke all on schema prayaan_meta from public,anon,authenticated,service_role;
alter table vt_meta.schema_migrations set schema prayaan_meta;
create view vt_meta.schema_migrations with (security_invoker=true) as
  select version,filename,checksum,source,applied_at from prayaan_meta.schema_migrations;
revoke all on vt_meta.schema_migrations from public,anon,authenticated,service_role;

-- Existing signed tokens live five minutes. Support old/new claim names while
-- denying contradictory identities; the same membership predicate still owns
-- access. app stays hidden from authenticated, as in the original bridge.
create function public.prayaan_realtime_can_read(topic text) returns boolean
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare claims jsonb; actor text;
begin
  claims := nullif(current_setting('request.jwt.claims',true),'')::jsonb;
  if claims ? 'prayaan_user_id' and claims ? 'vt_user_id'
    and claims->>'prayaan_user_id' is distinct from claims->>'vt_user_id' then
    return false;
  end if;
  actor := coalesce(claims->>'prayaan_user_id',claims->>'vt_user_id');
  return app.realtime_topic_allowed(actor,topic);
end $$;
revoke all on function public.prayaan_realtime_can_read(text) from public;
grant execute on function public.prayaan_realtime_can_read(text) to authenticated;
do $$ begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists vt_private_topics_read on realtime.messages';
    execute 'create policy prayaan_private_topics_read on realtime.messages for select to authenticated
      using (public.prayaan_realtime_can_read(realtime.topic()))';
  end if;
end $$;
