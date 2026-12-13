-- Platform access follows a fixed email roster. A verified VT session is
-- required; business membership and old platform_staff grants are irrelevant.
create table app.platform_admin_roster (
  email text primary key check (email = lower(email)),
  role text not null check (role in ('SUPER_ADMIN', 'ADMIN')),
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table app.platform_admin_roster enable row level security;
insert into app.platform_admin_roster(email,role) values
  ('lakshaygoyal5280@gmail.com','SUPER_ADMIN'),
  ('007rohanprasad@gmail.com','ADMIN'),
  ('niyazumra3@gmail.com','ADMIN'),
  ('shivendrasinghkushwah00n@gmail.com','ADMIN');

create or replace function app.platform_role() returns text language sql stable security definer
  set search_path=pg_catalog,pg_temp as $$
  select r.role from app.platform_admin_roster r
  join better_auth."user" u on lower(u.email)=r.email
  where u.id=app.actor_id() and u."emailVerified"=true and r.active
$$;

create or replace function app.platform_staff_active(target_user_id text) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select exists(select 1 from better_auth."user" u
    join app.platform_admin_roster r on r.email=lower(u.email)
    where u.id=target_user_id and u."emailVerified"=true and r.active)
$$;

drop policy platform_audit_read on app.platform_audit;
create policy platform_audit_read on app.platform_audit for select to vt_api
  using (app.platform_role()='SUPER_ADMIN');

create or replace function app.platform_staff_directory()
returns table(user_id text,email text,staff_role text,is_active boolean)
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
begin
  if app.platform_role() is distinct from 'SUPER_ADMIN' then raise exception 'super admin required'; end if;
  return query select u.id,r.email,r.role,r.active from app.platform_admin_roster r
    left join better_auth."user" u on lower(u.email)=r.email and u."emailVerified"=true
    order by r.role desc,r.email;
end $$;

create or replace function app.platform_user_by_email(exact_email text)
returns table(user_id text,email text)
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
begin
  if app.platform_role() is distinct from 'SUPER_ADMIN' then raise exception 'super admin required'; end if;
  return query select u.id,u.email from better_auth."user" u
    join app.platform_admin_roster r on r.email=lower(u.email)
    where r.email=lower(exact_email) and u."emailVerified"=true limit 1;
end $$;

create or replace function app.platform_assignees()
returns table(user_id text,display_name text)
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
begin
  if app.platform_role() is null then raise exception 'platform staff required'; end if;
  return query select u.id,u.name from better_auth."user" u
    join app.platform_admin_roster r on r.email=lower(u.email)
    where r.active and u."emailVerified"=true order by u.name,u.id limit 4;
end $$;

create or replace function app.set_platform_staff(target_user_id text,new_role text,enabled boolean)
returns void language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare target_email text;
declare fixed_role text;
begin
  if app.platform_role() is distinct from 'SUPER_ADMIN' then raise exception 'super admin required'; end if;
  select lower(u.email) into target_email from better_auth."user" u
    where u.id=target_user_id and u."emailVerified"=true;
  if target_email is null then raise exception 'verified user not found'; end if;
  select r.role into fixed_role from app.platform_admin_roster r where r.email=target_email;
  if fixed_role is null then raise exception 'account outside platform roster'; end if;
  if new_role is distinct from fixed_role then raise exception 'fixed platform role required'; end if;
  if fixed_role='SUPER_ADMIN' and not enabled then raise exception 'cannot revoke super admin'; end if;
  update app.platform_admin_roster set active=enabled,updated_at=now() where email=target_email;
end $$;
