-- Better Auth identity is set by the server with transaction-local
-- set_config('app.actor_user_id', validated_user_id, true).
drop policy baseline_api_access on app.profiles;
create policy profiles_actor on app.profiles to vt_api
  using (auth_user_id = nullif(current_setting('app.actor_user_id', true), ''))
  with check (auth_user_id = nullif(current_setting('app.actor_user_id', true), ''));

drop policy baseline_api_access on app.carts;
create policy carts_actor on app.carts to vt_api
  using (auth_user_id = nullif(current_setting('app.actor_user_id', true), ''))
  with check (auth_user_id = nullif(current_setting('app.actor_user_id', true), ''));

drop policy baseline_api_access on app.cart_items;
create policy cart_items_actor on app.cart_items to vt_api
  using (exists (select 1 from app.carts c where c.id=cart_id))
  with check (exists (select 1 from app.carts c where c.id=cart_id));
