-- Fleet inbox read state belongs to a business. The account-wide notification
-- record remains the source for Driver and Vendor inboxes.
create table app.fleet_notification_inbox (
  notification_id uuid not null references app.notifications(id) on delete cascade,
  fleet_business_id uuid not null references app.businesses(id),
  read_at timestamptz,
  primary key (notification_id, fleet_business_id)
);
create index fleet_notification_inbox_business_idx
  on app.fleet_notification_inbox (fleet_business_id, notification_id);

alter table app.fleet_notification_inbox enable row level security;
revoke all on app.fleet_notification_inbox from public, anon, authenticated;
grant select, update on app.fleet_notification_inbox to vt_api;
create policy fleet_notification_recipient on app.fleet_notification_inbox
  for select to vt_api using (
    exists (
      select 1 from app.notifications n
      where n.id = notification_id and n.auth_user_id = app.actor_id()
    ) and exists (
      select 1 from app.business_memberships m
      where m.business_id = fleet_business_id
        and m.auth_user_id = app.actor_id() and m.status = 'ACTIVE'
    ) and app.actor_has_capability(fleet_business_id, 'FLEET_OPERATOR')
  );
create policy fleet_notification_read on app.fleet_notification_inbox
  for update to vt_api using (
    exists (
      select 1 from app.notifications n
      where n.id = notification_id and n.auth_user_id = app.actor_id()
    ) and exists (
      select 1 from app.business_memberships m
      where m.business_id = fleet_business_id
        and m.auth_user_id = app.actor_id() and m.status = 'ACTIVE'
    ) and app.actor_has_capability(fleet_business_id, 'FLEET_OPERATOR')
  ) with check (
    exists (
      select 1 from app.notifications n
      where n.id = notification_id and n.auth_user_id = app.actor_id()
    ) and exists (
      select 1 from app.business_memberships m
      where m.business_id = fleet_business_id
        and m.auth_user_id = app.actor_id() and m.status = 'ACTIVE'
    ) and app.actor_has_capability(fleet_business_id, 'FLEET_OPERATOR')
  );

-- The driver SOS route inserts the account-wide record with the restricted API
-- role. A trigger records its Fleet target in the same transaction.
create function app.link_driver_sos_fleet_notification()
returns trigger language plpgsql security definer set search_path = pg_catalog as $$
declare target_business uuid;
begin
  if new.kind <> 'DRIVER_SOS' then return new; end if;
  select d.owner_business_id into target_business from app.drivers d
    where d.id::text = new.payload->>'driverId';
  if target_business is not null then
    insert into app.fleet_notification_inbox (notification_id, fleet_business_id)
      values (new.id, target_business) on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke all on function app.link_driver_sos_fleet_notification() from public;
create trigger link_driver_sos_fleet_notification
  after insert on app.notifications for each row
  execute function app.link_driver_sos_fleet_notification();

-- Historical rows without provable business attribution stay account-wide and
-- do not appear in a Fleet inbox. SOS rows carry a driver ID and are safe to map.
insert into app.fleet_notification_inbox (notification_id, fleet_business_id, read_at)
select n.id, d.owner_business_id, n.read_at
from app.notifications n join app.drivers d
  on d.id::text = n.payload->>'driverId'
where n.kind = 'DRIVER_SOS'
on conflict do nothing;
