-- Activation is the only public, pre-session database flow. It uses the
-- auth-side owner connection after exact phone and code validation. Runtime
-- access to activation records and onboarding slots is now actor scoped.
create or replace function app.actor_verified_phone(phone text) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (
    select 1 from better_auth."user" u
    where u.id = app.actor_id() and u."phoneNumber" = $1
      and u."phoneNumberVerified" = true)
$$;

create or replace function app.actor_pending_claim(driver_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (
    select 1 from app.drivers d
    where d.id = $1 and d.auth_user_id is null and d.status = 'PENDING_ACTIVATION'
      and app.actor_verified_phone(d.phone_e164)
      and exists (select 1 from app.onboarding_phones p
        where p.phone_e164 = d.phone_e164 and p.purpose = 'DRIVER' and p.expires_at > now()))
$$;

create or replace function app.actor_activation_code_ok(driver_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.drivers d where d.id = $1
    and (app.actor_member(d.owner_business_id) or app.actor_verified_phone(d.phone_e164)))
$$;

drop policy if exists drivers_read on app.drivers;
create policy drivers_read on app.drivers for select to vt_api
  using (auth_user_id = app.actor_id() or app.actor_member(owner_business_id)
    or (auth_user_id is null and status = 'PENDING_ACTIVATION'
      and app.actor_verified_phone(phone_e164)));

drop policy if exists baseline_api_access on app.driver_activation_codes;
create policy activation_codes_read on app.driver_activation_codes for select to vt_api
  using (app.actor_activation_code_ok(driver_id));
create policy activation_codes_create on app.driver_activation_codes for insert to vt_api
  with check (exists (select 1 from app.drivers d where d.id=driver_id
    and app.actor_member(d.owner_business_id)));
create policy activation_codes_write on app.driver_activation_codes for update to vt_api
  using (app.actor_activation_code_ok(driver_id))
  with check (app.actor_activation_code_ok(driver_id));

drop policy if exists baseline_api_access on app.onboarding_phones;
create policy onboarding_phones_read on app.onboarding_phones for select to vt_api
  using (app.actor_verified_phone(phone_e164));
create policy onboarding_phones_remove on app.onboarding_phones for delete to vt_api
  using (app.actor_verified_phone(phone_e164));
revoke insert,update on app.onboarding_phones from vt_api;

-- These helpers are intended for policy evaluation by the server's runtime
-- role, not callable by Supabase Data API roles or arbitrary PUBLIC members.
revoke all on all functions in schema app from public,anon,authenticated,service_role;
grant execute on all functions in schema app to vt_api;
alter default privileges for role postgres in schema app revoke execute on functions from public;
