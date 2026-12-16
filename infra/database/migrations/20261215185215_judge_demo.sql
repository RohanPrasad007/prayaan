-- Inert until an operator explicitly activates the chosen judge installation.
create table app.judge_demo_environment (
  singleton boolean primary key default true check(singleton),
  installation_id uuid not null unique,
  active boolean not null default false,
  expires_at timestamptz not null,
  seed_version integer not null default 1,
  database_mode text not null default 'ISOLATED' check(database_mode in ('ISOLATED','SHARED_STAGING')),
  staging_admin_access_confirmed_at timestamptz,
  check(database_mode<>'SHARED_STAGING' or staging_admin_access_confirmed_at is not null),
  created_at timestamptz not null default now()
);
create table app.judge_demo_accounts (
  account_key text primary key check(account_key in ('buyer-a','buyer-b','seller-a','seller-b','fleet','driver','admin')),
  installation_id uuid not null references app.judge_demo_environment(installation_id),
  auth_user_id text not null unique references better_auth."user"(id),
  app_scope text not null check(app_scope in ('vendor','fleet','driver','legacy')),
  label text not null,
  business_id uuid references app.businesses(id),
  check(auth_user_id='judge-demo:' || installation_id::text || ':' || account_key),
  check((account_key in ('buyer-a','buyer-b','seller-a','seller-b') and app_scope='vendor')
    or (account_key='fleet' and app_scope='fleet')
    or (account_key='driver' and app_scope='driver')
    or (account_key='admin' and app_scope='legacy'))
);
alter table app.judge_demo_environment enable row level security;
alter table app.judge_demo_accounts enable row level security;
revoke all on app.judge_demo_environment,app.judge_demo_accounts from public,anon,authenticated,service_role,prayaan_api;
-- Some existing staging installations have already removed the vt_api alias.
-- Do not recreate a legacy login merely to provision judge access.
do $$ begin
  if exists(select 1 from pg_roles where rolname='vt_api') then
    execute 'revoke all on app.judge_demo_environment,app.judge_demo_accounts from vt_api';
  end if;
  if exists(select 1 from pg_roles where rolname='sourceway_api') then
    execute 'revoke all on app.judge_demo_environment,app.judge_demo_accounts from sourceway_api';
  end if;
end $$;

-- Shared staging grants ordinary ADMIN only after explicit owner confirmation.
-- The real approved-email roster and its grant-management policy are unchanged.
create function app.is_judge_demo_admin(target_user_id text) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select exists(select 1 from app.judge_demo_accounts a
    join app.judge_demo_environment e on e.installation_id=a.installation_id
    join better_auth."user" u on u.id=a.auth_user_id
    join app.profiles p on p.auth_user_id=u.id
    where a.auth_user_id=target_user_id and a.account_key='admin' and a.app_scope='legacy'
      and u."emailVerified"=true and p.status='ACTIVE' and e.active and e.expires_at>now()
      and (e.database_mode='ISOLATED' or e.staging_admin_access_confirmed_at is not null))
$$;
revoke all on function app.is_judge_demo_admin(text) from public;
grant execute on function app.is_judge_demo_admin(text) to prayaan_api;
do $$ begin
  if exists(select 1 from pg_roles where rolname='vt_api') then
    execute 'grant execute on function app.is_judge_demo_admin(text) to vt_api';
  end if;
end $$;
create or replace function app.platform_role() returns text language sql stable security definer
set search_path=pg_catalog,pg_temp as $$
  select coalesce((select r.role from app.platform_admin_roster r
    join better_auth."user" u on lower(u.email)=r.email
    where u.id=app.actor_id() and u."emailVerified"=true and r.active
      and r.role=app.approved_platform_role(r.email)),
    case when app.is_judge_demo_admin(app.actor_id()) then 'ADMIN' end)
$$;
create or replace function app.platform_staff_active(target_user_id text) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select exists(select 1 from better_auth."user" u join app.platform_admin_roster r on r.email=lower(u.email)
    where u.id=target_user_id and u."emailVerified"=true and r.active and r.role=app.approved_platform_role(r.email))
    or app.is_judge_demo_admin(target_user_id)
$$;
create or replace function app.platform_assignees() returns table(user_id text,display_name text)
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
begin
  if app.platform_role() is null then raise exception 'platform staff required'; end if;
  return query select u.id,u.name from better_auth."user" u where
    exists(select 1 from app.platform_admin_roster r where r.email=lower(u.email) and r.active
      and u."emailVerified"=true and r.role=app.approved_platform_role(r.email))
    or app.is_judge_demo_admin(u.id) order by u.name,u.id limit 8;
end $$;
