-- Reference records are operator managed until the source catalogues are reviewed.
create table app.commodity_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  active boolean not null default true
);
create table app.commodities (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references app.commodity_categories(id),
  code text not null unique,
  name text not null,
  specification_schema jsonb not null default '{}'::jsonb,
  active boolean not null default true
);
create index commodities_category_idx on app.commodities (category_id,active);
create table app.packaging_types (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  weight_kg numeric(14,3) check (weight_kg > 0),
  volume_m3 numeric(14,4) check (volume_m3 > 0),
  source text not null default 'UNVERIFIED' check (source in ('UNVERIFIED','REVIEWED','DEMO')),
  active boolean not null default true
);
create table app.vehicle_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  active boolean not null default true
);
create table app.vehicle_models (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references app.vehicle_categories(id),
  manufacturer text not null,
  model_name text not null,
  payload_kg numeric(14,3) check (payload_kg > 0),
  volume_m3 numeric(14,4) check (volume_m3 > 0),
  source text not null default 'UNVERIFIED' check (source in ('UNVERIFIED','REVIEWED','DEMO')),
  active boolean not null default true,
  unique (category_id,manufacturer,model_name)
);
create index vehicle_models_category_idx on app.vehicle_models (category_id,active);
alter table app.product_lots add column commodity_id uuid references app.commodities(id);
alter table app.vehicles add column vehicle_model_id uuid references app.vehicle_models(id);
