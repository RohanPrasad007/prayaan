-- Forward-only Admin boundary. Preserve grants as evidence; never delete identities.
create function app.approved_platform_role(email_address text) returns text
language sql immutable set search_path=pg_catalog,pg_temp as $$
 select case lower(email_address)
 when 'lakshaygoyal5280@gmail.com' then 'SUPER_ADMIN'
 when '007rohanprasad@gmail.com' then 'ADMIN'
 when 'niyazumra3@gmail.com' then 'ADMIN'
 when 'shivendrasinghkushwah00n@gmail.com' then 'ADMIN' end
$$;
revoke all on function app.approved_platform_role(text) from public;
grant execute on function app.approved_platform_role(text) to prayaan_api,vt_api;
create table app.platform_roster_remediation (
 email text primary key, previous_role text not null, previous_active boolean not null,
 previous_updated_at timestamptz not null, recorded_at timestamptz not null default now(),
 reason text not null default 'Admin audit A01: outside approved email/role policy'
);
alter table app.platform_roster_remediation enable row level security;
revoke all on app.platform_roster_remediation from public,prayaan_api,vt_api;
insert into app.platform_roster_remediation(email,previous_role,previous_active,previous_updated_at)
 select email,role,active,updated_at from app.platform_admin_roster
 where app.approved_platform_role(email) is distinct from role;
update app.platform_admin_roster set active=false,updated_at=now()
 where app.approved_platform_role(email) is null and active;
update app.platform_admin_roster set role=app.approved_platform_role(email),updated_at=now()
 where app.approved_platform_role(email) is not null and role is distinct from app.approved_platform_role(email);
alter table app.platform_admin_roster add constraint platform_active_approved_role
 check (not active or coalesce(role=app.approved_platform_role(email),false));
create or replace function app.platform_role() returns text language sql stable security definer
 set search_path=pg_catalog,pg_temp as $$
 select r.role from app.platform_admin_roster r join better_auth."user" u on lower(u.email)=r.email
 where u.id=app.actor_id() and u."emailVerified"=true and r.active
 and r.role=app.approved_platform_role(r.email)
$$;
create or replace function app.platform_staff_active(target_user_id text) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select exists(select 1 from better_auth."user" u join app.platform_admin_roster r on r.email=lower(u.email)
 where u.id=target_user_id and u."emailVerified"=true and r.active and r.role=app.approved_platform_role(r.email))
$$;
create or replace function app.platform_staff_directory()
returns table(user_id text,email text,staff_role text,is_active boolean)
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
begin
 if app.platform_role() is distinct from 'SUPER_ADMIN' then raise exception 'super admin required'; end if;
 return query select u.id,r.email,r.role,r.active from app.platform_admin_roster r
 left join better_auth."user" u on lower(u.email)=r.email and u."emailVerified"=true
 where r.role=app.approved_platform_role(r.email) order by r.role desc,r.email;
end $$;
create or replace function app.platform_assignees() returns table(user_id text,display_name text)
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
begin
 if app.platform_role() is null then raise exception 'platform staff required'; end if;
 return query select u.id,u.name from better_auth."user" u join app.platform_admin_roster r on r.email=lower(u.email)
 where r.active and u."emailVerified"=true and r.role=app.approved_platform_role(r.email) order by u.name,u.id limit 4;
end $$;
create or replace function app.platform_user_by_email(exact_email text) returns table(user_id text,email text)
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
begin
 if app.platform_role() is distinct from 'SUPER_ADMIN' then raise exception 'super admin required'; end if;
 return query select u.id,u.email from better_auth."user" u join app.platform_admin_roster r on r.email=lower(u.email)
 where r.email=lower(exact_email) and u."emailVerified"=true and r.role=app.approved_platform_role(r.email) limit 1;
end $$;
create or replace function app.set_platform_staff(target_user_id text,new_role text,enabled boolean)
returns void language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare target_email text; fixed_role text;
begin
 if app.platform_role() is distinct from 'SUPER_ADMIN' then raise exception 'super admin required'; end if;
 select lower(u.email) into target_email from better_auth."user" u where u.id=target_user_id and u."emailVerified"=true;
 if target_email is null then raise exception 'verified user not found'; end if;
 fixed_role:=app.approved_platform_role(target_email);
 if fixed_role is null then raise exception 'account outside platform roster'; end if;
 if new_role is distinct from fixed_role then raise exception 'fixed platform role required'; end if;
 if fixed_role='SUPER_ADMIN' and not enabled then raise exception 'cannot revoke super admin'; end if;
 update app.platform_admin_roster set active=enabled,updated_at=now() where email=target_email;
end $$;
-- Internal-only lifecycle; never alters customer support/dispute/incident outcomes.
alter table app.platform_case_triage add column internal_state text not null default 'OPEN'
 check(internal_state in ('OPEN','ACKNOWLEDGED','ESCALATED','CLOSED_INTERNAL'));

-- Bounded Admin workspace reads still require a current verified approved role.
create policy platform_workspace_cargo on app.consignments for select to prayaan_api,vt_api using(app.platform_role() is not null);
create policy platform_workspace_trip_cargo on app.trip_consignments for select to prayaan_api,vt_api using(app.platform_role() is not null);
create policy platform_workspace_bank_status on app.direct_bank_instructions for select to prayaan_api,vt_api using(app.platform_role() is not null);
