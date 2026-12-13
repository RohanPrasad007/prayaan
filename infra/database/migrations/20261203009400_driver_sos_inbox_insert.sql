-- Resolve recipients inside a narrow RLS helper. A driver cannot otherwise
-- read another user's business_memberships row through the runtime role.
create function app.driver_sos_recipients(driver_id text) returns table(auth_user_id text)
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select distinct m.auth_user_id from app.drivers d
  join app.businesses b on b.id=d.owner_business_id and b.status='ACTIVE'
  join app.business_capabilities c on c.business_id=b.id
    and c.capability='FLEET_OPERATOR' and c.status='ACTIVE'
  join app.business_memberships m on m.business_id=b.id and m.status='ACTIVE'
  where d.id::text=driver_id and d.auth_user_id=app.actor_id() and d.status='ACTIVE'
$$;
revoke all on function app.driver_sos_recipients(text) from public;
grant execute on function app.driver_sos_recipients(text) to vt_api;

-- Other notification writes remain worker-only.
create policy notifications_driver_sos_insert on app.notifications for insert to vt_api
  with check (
    kind='DRIVER_SOS'
    and auth_user_id in (
      select recipient.auth_user_id from app.driver_sos_recipients(payload->>'driverId') recipient)
  );
