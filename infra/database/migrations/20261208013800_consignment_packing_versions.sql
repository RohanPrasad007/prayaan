-- An immutable seller-declared planning load. It is neither final packed
-- measurement nor vehicle fit; the goods order can exist before this step.
alter table app.consignments add column packing_version integer
  check (packing_version > 0);
alter table app.consignments drop constraint consignments_cargo_measurement_source_check;
alter table app.consignments add constraint consignments_cargo_measurement_source_check
  check (cargo_measurement_source in
    ('PROVISIONAL','SELLER_CONFIRMED','DEMO_BUYER_CONFIRMED','SELLER_DECLARED_PLANNING'));

create table app.consignment_packing_versions (
  consignment_id uuid not null references app.consignments(id) on delete restrict,
  version integer not null check (version > 0),
  lines jsonb not null check (jsonb_typeof(lines)='array' and jsonb_array_length(lines) between 1 and 100),
  package_count integer not null check (package_count between 1 and 100000),
  gross_weight_kg_upper_bound numeric(14,3) not null check (gross_weight_kg_upper_bound > 0),
  volume_m3 numeric(14,4) not null check (volume_m3 > 0),
  non_stackable_floor_m2 numeric(14,6) not null check (non_stackable_floor_m2 >= 0),
  has_partial_pack boolean not null,
  declared_by text not null references better_auth."user"(id) on delete restrict,
  declared_at timestamptz not null default now(),
  primary key (consignment_id,version)
);
alter table app.consignments add constraint consignments_packing_version_fk
  foreign key (id,packing_version)
  references app.consignment_packing_versions(consignment_id,version)
  deferrable initially deferred;

alter table app.consignment_packing_versions enable row level security;
grant select,insert on app.consignment_packing_versions to vt_api;
create policy consignment_packing_versions_read on app.consignment_packing_versions
  for select to vt_api using (
    exists (select 1 from app.consignments c where c.id=consignment_id));
create policy consignment_packing_versions_insert on app.consignment_packing_versions
  for insert to vt_api with check (
    declared_by=app.actor_id() and exists (
      select 1 from app.consignments c
      where c.id=consignment_id and app.actor_member(c.seller_business_id)));
