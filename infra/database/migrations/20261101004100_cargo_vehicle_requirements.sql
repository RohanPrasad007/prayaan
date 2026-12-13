-- Explicit cargo handling requirements and declared vehicle capabilities.
-- These are fleet/seller declarations, not external certification results.
alter table app.vehicles add column refrigerated boolean not null default false;
alter table app.vehicles add column hazmat_permitted boolean not null default false;
alter table app.vehicles add column max_cargo_length_m numeric(8,2)
  check (max_cargo_length_m > 0);
alter table app.consignments add column required_body_type text;
alter table app.consignments add column requires_refrigeration boolean not null default false;
alter table app.consignments add column is_hazmat boolean not null default false;
alter table app.consignments add column max_package_length_m numeric(8,2)
  check (max_package_length_m > 0);
