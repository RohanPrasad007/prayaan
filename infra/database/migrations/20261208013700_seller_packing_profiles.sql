-- Reusable seller declarations. Every edit adds an immutable version; booked
-- consignments will later snapshot the selected version and quantity.
create table app.seller_packing_profiles (
  id uuid primary key default gen_random_uuid(),
  seller_business_id uuid not null references app.businesses(id) on delete restrict,
  sale_unit_code text not null references app.units(code),
  name text not null check (char_length(name) between 2 and 120),
  current_version integer not null default 1 check (current_version > 0),
  archived_at timestamptz,
  created_by text not null references better_auth."user"(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index seller_packing_profiles_active_name_idx
  on app.seller_packing_profiles (seller_business_id, lower(name))
  where archived_at is null;
create index seller_packing_profiles_scope_idx
  on app.seller_packing_profiles (seller_business_id, created_at desc, id desc);

create table app.seller_packing_profile_versions (
  profile_id uuid not null references app.seller_packing_profiles(id) on delete restrict,
  version integer not null check (version > 0),
  package_type text not null check (char_length(package_type) between 2 and 60),
  units_per_pack numeric(18,4) not null check (units_per_pack > 0),
  length_mm integer not null check (length_mm between 1 and 20000),
  width_mm integer not null check (width_mm between 1 and 20000),
  height_mm integer not null check (height_mm between 1 and 20000),
  gross_weight_grams integer not null check (gross_weight_grams between 1 and 100000000),
  stackable boolean not null,
  max_stack_height_mm integer check (max_stack_height_mm between 1 and 20000),
  created_by text not null references better_auth."user"(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (profile_id,version),
  check (max_stack_height_mm is null or (stackable and max_stack_height_mm >= height_mm))
);
alter table app.seller_packing_profiles add constraint seller_packing_profiles_current_version_fk
  foreign key (id,current_version)
  references app.seller_packing_profile_versions(profile_id,version)
  deferrable initially deferred;

alter table app.seller_packing_profiles enable row level security;
alter table app.seller_packing_profile_versions enable row level security;
grant select,insert on app.seller_packing_profiles to vt_api;
grant update(name,current_version,archived_at,updated_at)
  on app.seller_packing_profiles to vt_api;
grant select,insert on app.seller_packing_profile_versions to vt_api;
create policy seller_packing_profiles_read on app.seller_packing_profiles
  for select to vt_api using (app.actor_member(seller_business_id));
create policy seller_packing_profiles_insert on app.seller_packing_profiles
  for insert to vt_api with check (
    app.actor_member(seller_business_id) and created_by=app.actor_id());
create policy seller_packing_profiles_update on app.seller_packing_profiles
  for update to vt_api using (app.actor_member(seller_business_id))
  with check (app.actor_member(seller_business_id));
create policy seller_packing_profile_versions_read on app.seller_packing_profile_versions
  for select to vt_api using (exists (
    select 1 from app.seller_packing_profiles p where p.id=profile_id));
create policy seller_packing_profile_versions_insert on app.seller_packing_profile_versions
  for insert to vt_api with check (
    created_by=app.actor_id() and exists (
      select 1 from app.seller_packing_profiles p where p.id=profile_id));
