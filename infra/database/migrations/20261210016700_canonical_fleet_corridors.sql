-- Keep old city/spatial coverage as legacy; never infer a confirmed operating base.
alter table app.business_locations add constraint business_locations_id_business_unique unique(id,business_id);
alter table app.fleet_service_corridors
  add column version integer not null default 1 check(version>0),
  add column origin_location_id uuid,
  add column origin_location_version integer,
  add column destination_location_id uuid,
  add column destination_location_version integer,
  add column origin_location jsonb,
  add column destination_location jsonb,
  add foreign key(origin_location_id,origin_location_version) references app.business_location_versions(location_id,version),
  add foreign key(destination_location_id,destination_location_version) references app.business_location_versions(location_id,version),
  add foreign key(origin_location_id,fleet_business_id) references app.business_locations(id,business_id),
  add foreign key(destination_location_id,fleet_business_id) references app.business_locations(id,business_id),
  add constraint corridor_location_provenance check (
    (origin_location_id is null and origin_location_version is null and destination_location_id is null
      and destination_location_version is null and origin_location is null and destination_location is null)
    or coalesce((origin_location_id is not null and destination_location_id is not null
      and origin_location_id<>destination_location_id
      and origin_location_version>0 and destination_location_version>0
      and origin_location->>'sourceLocationId'=origin_location_id::text
      and destination_location->>'sourceLocationId'=destination_location_id::text
      and origin_location->>'sourceLocationVersion'=origin_location_version::text
      and destination_location->>'sourceLocationVersion'=destination_location_version::text
      and origin_location->>'confirmationStatus'='USER_CONFIRMED'
      and destination_location->>'confirmationStatus'='USER_CONFIRMED'
      and origin_geog is not null and destination_geog is not null),false));

-- Two gates in the same city/PIN are different corridors; direction also matters.
do $$ declare item record; begin
  for item in select c.conname from pg_constraint c where c.conrelid='app.fleet_service_corridors'::regclass
    and c.contype='u' and (select array_agg(a.attname::text order by k.ordinality)
      from unnest(c.conkey) with ordinality k(attnum,ordinality)
      join pg_attribute a on a.attrelid=c.conrelid and a.attnum=k.attnum)
        =array['fleet_business_id','origin_city','destination_city']::text[]
  loop execute format('alter table app.fleet_service_corridors drop constraint %I',item.conname); end loop;
end $$;
create unique index fleet_corridors_legacy_city_pair on app.fleet_service_corridors(fleet_business_id,origin_city,destination_city)
  where origin_location_id is null;
create unique index fleet_corridors_saved_gate_pair on app.fleet_service_corridors(fleet_business_id,origin_location_id,destination_location_id)
  where origin_location_id is not null;
create index fleet_corridors_origin_version on app.fleet_service_corridors(origin_location_id,origin_location_version) where origin_location_id is not null;
create index fleet_corridors_destination_version on app.fleet_service_corridors(destination_location_id,destination_location_version) where destination_location_id is not null;
grant update(origin_city,destination_city,version,origin_location_id,origin_location_version,destination_location_id,
  destination_location_version,origin_location,destination_location) on app.fleet_service_corridors to vt_api;

-- A spatial corridor cannot fall back to all loads sharing its city names.
-- Radius is straight-line coverage of endpoints, never a directed road distance.
create or replace function app.fleet_corridor_match(fleet_id uuid,consignment_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,extensions,pg_temp as $$
  select app.actor_member($1) and exists (
    select 1 from app.fleet_service_corridors fc join app.businesses b on b.id=fc.fleet_business_id and b.status='ACTIVE'
    join app.business_capabilities cap on cap.business_id=b.id and cap.capability='FLEET_OPERATOR' and cap.status='ACTIVE'
    join app.consignments c on c.id=$2 and c.status in ('PENDING','READY')
    join app.orders o on o.id=c.order_id and o.status='CONFIRMED'
    where fc.fleet_business_id=$1 and (
      (fc.origin_geog is null and fc.destination_geog is null
        and lower(btrim(c.origin->>'city'))=fc.origin_city and lower(btrim(c.destination->>'city'))=fc.destination_city)
      or (fc.origin_geog is not null and c.origin_geog is not null and c.destination_geog is not null
        and extensions.ST_DWithin(fc.origin_geog,c.origin_geog,fc.radius_m)
        and extensions.ST_DWithin(fc.destination_geog,c.destination_geog,fc.radius_m))))
$$;
