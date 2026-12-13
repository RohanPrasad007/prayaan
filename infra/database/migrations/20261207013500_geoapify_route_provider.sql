-- Preserve historic ORS estimates while allowing explicitly labelled Geoapify car routes.
alter table app.freight_estimates
  drop constraint if exists freight_estimates_route_provider_check;

alter table app.freight_estimates
  add constraint freight_estimates_route_provider_check
    check (route_provider in ('OPENROUTESERVICE', 'GEOAPIFY'));
