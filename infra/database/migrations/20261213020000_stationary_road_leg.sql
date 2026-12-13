-- A provider-confirmed stationary road leg may have zero distance/time.
-- All provider provenance, geometry and affirmative review remain mandatory.
alter table app.route_legs
  drop constraint route_legs_road_provenance_check,
  add constraint route_legs_road_provenance_check check (
    source <> 'ROAD_PROVIDER' or (
      coalesce(duration_seconds >= 0 and (duration_seconds > 0 or distance_m = 0), false)
      and coalesce(road_provider in ('GEOAPIFY', 'OPENROUTESERVICE'), false)
      and coalesce(road_profile in ('drive', 'driving-car'), false)
      and road_observed_at is not null
      and road_geometry is not null
      and coalesce(route_version > 0, false)
      and road_reviewed_at is not null
      and road_reviewed_by is not null
    )
  );
