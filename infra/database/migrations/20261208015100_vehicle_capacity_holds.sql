-- Short-lived vehicle claims for a future capacity-backed transport request.
-- Existing ACCEPTED requests are not retroactively represented by a hold.
create table app.vehicle_capacity_holds (
  id uuid primary key default gen_random_uuid(),
  transport_request_id uuid not null references app.transport_requests(id) on delete restrict,
  fleet_business_id uuid not null references app.businesses(id) on delete restrict,
  vehicle_id uuid not null references app.vehicles(id) on delete restrict,
  during tstzrange not null,
  cargo_version integer not null check (cargo_version > 0),
  packing_version integer not null check (packing_version > 0),
  status text not null default 'ACTIVE'
    check (status in ('ACTIVE','CONSUMED','RELEASED','EXPIRED')),
  expires_at timestamptz not null,
  trip_id uuid references app.trips(id) on delete restrict,
  claimed_by_auth_user_id text not null references better_auth."user"(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vehicle_hold_window_check check (
    not isempty(during) and not lower_inf(during) and not upper_inf(during)
    and lower_inc(during) and not upper_inc(during)
    and upper(during) - lower(during) <= interval '90 days'
  ),
  constraint vehicle_hold_expiry_check check (
    expires_at > created_at and expires_at <= created_at + interval '15 minutes'
  ),
  constraint vehicle_hold_consumed_trip_check check (
    (status = 'CONSUMED') = (trip_id is not null)
  )
);

-- Expired rows must be transitioned to EXPIRED under the shared vehicle lock.
-- A time-dependent partial predicate cannot safely express expiry.
create unique index vehicle_capacity_holds_active_request_uq
  on app.vehicle_capacity_holds(transport_request_id) where status='ACTIVE';
alter table app.vehicle_capacity_holds add constraint vehicle_capacity_holds_no_overlap
  exclude using gist (vehicle_id with =, during with &&) where (status='ACTIVE');
create index vehicle_capacity_holds_fleet_created_idx
  on app.vehicle_capacity_holds(fleet_business_id,created_at desc);
create index vehicle_capacity_holds_expiry_idx
  on app.vehicle_capacity_holds(expires_at) where status='ACTIVE';

create function app.guard_vehicle_capacity_hold_update() returns trigger
language plpgsql set search_path=pg_catalog,pg_temp as $$
begin
  if row(new.transport_request_id,new.fleet_business_id,new.vehicle_id,new.during,
      new.cargo_version,new.packing_version,new.expires_at,new.claimed_by_auth_user_id,
      new.created_at)
    is distinct from row(old.transport_request_id,old.fleet_business_id,old.vehicle_id,
      old.during,old.cargo_version,old.packing_version,old.expires_at,
      old.claimed_by_auth_user_id,old.created_at) then
    raise exception 'Vehicle hold identity and evidence are immutable' using errcode='23514';
  end if;
  if old.status <> 'ACTIVE' or new.status not in ('CONSUMED','RELEASED','EXPIRED') then
    raise exception 'Vehicle hold transition is invalid' using errcode='23514';
  end if;
  new.updated_at:=now();
  return new;
end $$;
create trigger guard_vehicle_capacity_hold_update
  before update on app.vehicle_capacity_holds
  for each row when (old is distinct from new)
  execute function app.guard_vehicle_capacity_hold_update();

alter table app.vehicle_capacity_holds enable row level security;
grant select,insert,update on app.vehicle_capacity_holds to vt_api;
create policy vehicle_capacity_holds_read on app.vehicle_capacity_holds
  for select to vt_api using (
    app.actor_member(fleet_business_id)
    and app.actor_has_capability(fleet_business_id,'FLEET_OPERATOR')
    and exists (select 1 from app.businesses b
      where b.id=fleet_business_id and b.status='ACTIVE')
  );
create policy vehicle_capacity_holds_insert on app.vehicle_capacity_holds
  for insert to vt_api with check (
    claimed_by_auth_user_id=app.actor_id()
    and app.actor_member(fleet_business_id)
    and app.actor_has_capability(fleet_business_id,'FLEET_OPERATOR')
    and exists (select 1 from app.businesses b
      where b.id=fleet_business_id and b.status='ACTIVE')
    and exists (select 1 from app.vehicles v
      where v.id=vehicle_id and v.owner_business_id=fleet_business_id
        and v.archived_at is null and v.status='AVAILABLE')
    and exists (select 1 from app.transport_requests r
      join app.consignments c on c.id=r.consignment_id
      where r.id=transport_request_id and r.owner_business_id=fleet_business_id
        and r.status='ACCEPTED' and c.version=cargo_version
        and c.packing_version=packing_version)
  );
create policy vehicle_capacity_holds_update on app.vehicle_capacity_holds
  for update to vt_api using (
    app.actor_member(fleet_business_id)
    and app.actor_has_capability(fleet_business_id,'FLEET_OPERATOR')
  ) with check (
    app.actor_member(fleet_business_id)
    and app.actor_has_capability(fleet_business_id,'FLEET_OPERATOR')
    and exists (select 1 from app.vehicles v
      where v.id=vehicle_id and v.owner_business_id=fleet_business_id)
  );
