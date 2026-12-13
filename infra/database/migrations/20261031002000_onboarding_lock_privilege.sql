-- SELECT ... FOR UPDATE in business creation requires UPDATE table privilege.
-- Keep the row lock while confining any runtime update to the verified phone.
grant update on app.onboarding_phones to vt_api;
create policy onboarding_phones_write on app.onboarding_phones for update to vt_api
  using (app.actor_verified_phone(phone_e164))
  with check (app.actor_verified_phone(phone_e164));
