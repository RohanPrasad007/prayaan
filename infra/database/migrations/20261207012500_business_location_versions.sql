-- Saved operational locations. Versions are immutable; confirmation means a
-- business user explicitly selected a pin, not that a provider verified a gate.
create table app.business_locations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references app.businesses(id) on delete restrict,
  kind text not null check (kind in ('PICKUP_GATE','DELIVERY_GATE','OPERATING_BASE','OTHER')),
  current_version integer not null default 1 check (current_version > 0),
  archived_at timestamptz,
  created_by text not null references better_auth."user"(id) on delete restrict,
  created_at timestamptz not null default now()
);
create index business_locations_scope_idx on app.business_locations(business_id,kind,created_at desc)
  where archived_at is null;
create table app.business_location_versions (
  location_id uuid not null references app.business_locations(id) on delete restrict,
  version integer not null check (version > 0),
  label text not null check (length(label) between 2 and 180),
  country_code text not null default 'IN' check (country_code='IN'),
  state text,
  district text,
  city text not null check (length(city) between 2 and 100),
  locality text,
  pin_code text check (pin_code ~ '^[0-9]{6}$'),
  address_line text,
  building text,
  gate text,
  landmark text,
  instructions text,
  latitude numeric(10,6),
  longitude numeric(10,6),
  source text not null check (source in ('MANUAL_PIN','MANUAL_TEXT','LEGACY_TEXT','ORS_PELIAS','GEOAPIFY')),
  place_id text,
  precision text not null check (precision in ('GATE','ADDRESS','STREET','LOCALITY','CITY','PIN_CENTROID','UNKNOWN')),
  confirmation_status text not null check (confirmation_status in ('UNCONFIRMED','USER_CONFIRMED')),
  created_by text not null references better_auth."user"(id) on delete restrict,
  created_at timestamptz not null default now(),
  confirmed_by text references better_auth."user"(id) on delete restrict,
  confirmed_at timestamptz,
  primary key (location_id,version),
  check ((latitude is null)=(longitude is null)),
  check (latitude is null or (latitude between 5 and 39 and longitude between 67 and 99)),
  check ((confirmation_status='UNCONFIRMED' and confirmed_by is null and confirmed_at is null)
    or (confirmation_status='USER_CONFIRMED' and latitude is not null
      and confirmed_by is not null and confirmed_at is not null)),
  check (source <> 'MANUAL_PIN' or latitude is not null)
);
alter table app.business_locations enable row level security;
alter table app.business_location_versions enable row level security;
grant select,insert,update on app.business_locations to vt_api;
grant select,insert on app.business_location_versions to vt_api;
create policy business_locations_read on app.business_locations for select to vt_api
  using (app.actor_member(business_id));
create policy business_locations_create on app.business_locations for insert to vt_api
  with check (created_by=app.actor_id() and app.actor_member(business_id));
create policy business_locations_update on app.business_locations for update to vt_api
  using (app.actor_member(business_id)) with check (app.actor_member(business_id));
create policy business_location_versions_read on app.business_location_versions for select to vt_api
  using (exists (select 1 from app.business_locations l where l.id=location_id));
create policy business_location_versions_create on app.business_location_versions for insert to vt_api
  with check (created_by=app.actor_id() and exists
    (select 1 from app.business_locations l where l.id=location_id));
