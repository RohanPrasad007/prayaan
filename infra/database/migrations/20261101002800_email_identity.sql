-- Email OTP identity is additive so existing phone-based development users keep
-- their current session and driver records. Email addresses are normalized by
-- API input and stored lowercase.
create table app.onboarding_emails (
  email text primary key check (email = lower(email)),
  purpose text not null check (purpose in ('BUSINESS','DRIVER')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table app.onboarding_emails enable row level security;
alter table app.drivers add column email text unique check (email = lower(email));

create or replace function app.actor_verified_email(wanted text) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (
    select 1 from better_auth."user" u
    where u.id = app.actor_id() and u.email = $1 and u."emailVerified" = true)
$$;

create or replace function app.actor_pending_claim(driver_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (
    select 1 from app.drivers d
    where d.id = $1 and d.auth_user_id is null and d.status = 'PENDING_ACTIVATION'
      and (
        (app.actor_verified_phone(d.phone_e164) and exists (
          select 1 from app.onboarding_phones p where p.phone_e164 = d.phone_e164
            and p.purpose = 'DRIVER' and p.expires_at > now()))
        or (app.actor_verified_email(d.email) and exists (
          select 1 from app.onboarding_emails e where e.email = d.email
            and e.purpose = 'DRIVER' and e.expires_at > now()))
      ))
$$;

create or replace function app.actor_activation_code_ok(driver_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.drivers d where d.id = $1
    and (app.actor_member(d.owner_business_id) or app.actor_verified_phone(d.phone_e164)
      or app.actor_verified_email(d.email)))
$$;

drop policy drivers_read on app.drivers;
create policy drivers_read on app.drivers for select to vt_api
  using (auth_user_id = app.actor_id() or app.actor_member(owner_business_id)
    or (auth_user_id is null and status = 'PENDING_ACTIVATION'
      and (app.actor_verified_phone(phone_e164) or app.actor_verified_email(email))));

create policy onboarding_emails_read on app.onboarding_emails for select to vt_api
  using (app.actor_verified_email(email));
create policy onboarding_emails_write on app.onboarding_emails for update to vt_api
  using (app.actor_verified_email(email)) with check (app.actor_verified_email(email));
create policy onboarding_emails_remove on app.onboarding_emails for delete to vt_api
  using (app.actor_verified_email(email));
grant select,update,delete on app.onboarding_emails to vt_api;
revoke insert on app.onboarding_emails from vt_api;

revoke all on function app.actor_verified_email(text) from public,anon,authenticated,service_role;
grant execute on function app.actor_verified_email(text) to vt_api;
