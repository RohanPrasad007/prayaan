alter table app.freight_estimates
  add column route_provider text check (route_provider in ('OPENROUTESERVICE')),
  add column route_profile text,
  add column route_observed_at timestamptz,
  add column route_truck_safe boolean not null default false,
  add column route_duration_seconds integer check (route_duration_seconds > 0),
  add constraint freight_route_metadata_together check (
    (route_provider is null and route_profile is null and route_observed_at is null and route_duration_seconds is null)
    or (route_provider is not null and route_profile is not null and route_observed_at is not null and route_duration_seconds is not null));
