-- Account state remains in drivers.status. Shift state and the fleet owner's
-- standing truck allocation are independent of a trip assignment.
alter table app.drivers
  add column duty_status text not null default 'off_duty'
    check (duty_status in ('on_duty','off_duty','on_trip','break')),
  add column duty_status_updated_at timestamptz not null default now(),
  add column assigned_vehicle_id uuid;

alter table app.vehicles add constraint vehicles_id_owner_unique unique (id,owner_business_id);
alter table app.drivers add constraint drivers_standing_vehicle_same_owner
  foreign key (assigned_vehicle_id,owner_business_id)
  references app.vehicles (id,owner_business_id);
create unique index drivers_standing_vehicle_unique on app.drivers (assigned_vehicle_id)
  where assigned_vehicle_id is not null;
create index drivers_owner_duty_idx on app.drivers (owner_business_id,duty_status)
  where status='ACTIVE';

-- Existing trips may be in progress when this migration is deployed.
update app.drivers d set duty_status='on_trip',duty_status_updated_at=now()
where exists (
  select 1 from app.driver_assignments a join app.trips t on t.id=a.trip_id
  where a.driver_id=d.id and a.status='ACKNOWLEDGED' and t.status='IN_PROGRESS'
);

create function app.guard_driver_operational_update() returns trigger
language plpgsql as $$
begin
  if new.assigned_vehicle_id is distinct from old.assigned_vehicle_id
     and current_user = 'vt_api'
     and not app.actor_member(old.owner_business_id) then
    raise exception 'Only the fleet owner may change the standing vehicle'
      using errcode='42501';
  end if;
  if new.duty_status is distinct from old.duty_status then
    if new.duty_status='on_trip' and not exists (
      select 1 from app.driver_assignments a join app.trips t on t.id=a.trip_id
      where a.driver_id=new.id and a.status='ACKNOWLEDGED' and t.status='IN_PROGRESS'
    ) then
      raise exception 'On-trip duty requires an active acknowledged trip'
        using errcode='23514';
    end if;
    if new.duty_status<>'on_trip' and exists (
      select 1 from app.driver_assignments a join app.trips t on t.id=a.trip_id
      where a.driver_id=new.id and a.status='ACKNOWLEDGED' and t.status='IN_PROGRESS'
    ) then
      raise exception 'Active trip requires on-trip duty'
        using errcode='23514';
    end if;
    new.duty_status_updated_at=now();
  else
    new.duty_status_updated_at=old.duty_status_updated_at;
  end if;
  return new;
end $$;
create trigger driver_operational_update_guard before update on app.drivers
  for each row execute function app.guard_driver_operational_update();
revoke all on function app.guard_driver_operational_update() from public,anon,authenticated,service_role;

-- Let an activated driver read the standing truck before any trip exists.
create or replace function app.actor_vehicle_reachable(vehicle_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.trips t
    where t.planned_vehicle_id = $1 and app.actor_trip_ok(t.id))
    or exists (select 1 from app.drivers d where d.assigned_vehicle_id=$1
      and d.auth_user_id=app.actor_id() and d.status='ACTIVE')
$$;
