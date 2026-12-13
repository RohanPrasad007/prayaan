create extension if not exists postgis with schema extensions;

alter table app.consignments
  add column origin_geog extensions.geography(Point,4326),
  add column destination_geog extensions.geography(Point,4326);
create index consignments_origin_geog_idx on app.consignments using gist(origin_geog);
create index consignments_destination_geog_idx on app.consignments using gist(destination_geog);

create function app.address_geog(address jsonb) returns extensions.geography
language plpgsql immutable set search_path=pg_catalog,extensions,pg_temp as $$
declare lat numeric; lon numeric;
begin
  if jsonb_typeof(address->'latitude') <> 'number' or jsonb_typeof(address->'longitude') <> 'number' then
    return null;
  end if;
  lat := (address->>'latitude')::numeric;
  lon := (address->>'longitude')::numeric;
  if lat < -90 or lat > 90 or lon < -180 or lon > 180 then return null; end if;
  return extensions.ST_SetSRID(extensions.ST_MakePoint(lon::float8,lat::float8),4326)::extensions.geography;
end $$;

create function app.sync_consignment_geog() returns trigger
language plpgsql set search_path=pg_catalog,pg_temp as $$
begin
  new.origin_geog := app.address_geog(new.origin);
  new.destination_geog := app.address_geog(new.destination);
  return new;
end $$;
create trigger consignments_sync_geog before insert or update of origin,destination on app.consignments
  for each row execute function app.sync_consignment_geog();
update app.consignments set origin=origin where origin ? 'latitude' or destination ? 'latitude';

alter table app.fleet_service_corridors
  add column origin_geog extensions.geography(Point,4326),
  add column destination_geog extensions.geography(Point,4326),
  add column radius_m integer not null default 50000 check (radius_m between 1000 and 200000),
  add constraint corridor_points_together check ((origin_geog is null) = (destination_geog is null));
create index fleet_corridor_origin_geog_idx on app.fleet_service_corridors using gist(origin_geog);
create index fleet_corridor_destination_geog_idx on app.fleet_service_corridors using gist(destination_geog);

create or replace function app.fleet_corridor_match(fleet_id uuid, consignment_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,extensions,pg_temp as $$
  select app.actor_member($1) and exists (
    select 1 from app.fleet_service_corridors fc
    join app.businesses b on b.id=fc.fleet_business_id and b.status='ACTIVE'
    join app.business_capabilities cap on cap.business_id=b.id
      and cap.capability='FLEET_OPERATOR' and cap.status='ACTIVE'
    join app.consignments c on c.id=$2 and c.status='READY'
    join app.orders o on o.id=c.order_id and o.status='CONFIRMED'
    where fc.fleet_business_id=$1 and (
      (lower(btrim(c.origin->>'city'))=fc.origin_city
       and lower(btrim(c.destination->>'city'))=fc.destination_city)
      or (fc.origin_geog is not null and c.origin_geog is not null and c.destination_geog is not null
        and extensions.ST_DWithin(fc.origin_geog,c.origin_geog,fc.radius_m)
        and extensions.ST_DWithin(fc.destination_geog,c.destination_geog,fc.radius_m))
    )
  )
$$;
