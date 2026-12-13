-- A structured affirmative confirmation, reviewer and time establish review.
-- Free text is optional context and must not be fabricated to satisfy a length.
alter table app.route_legs
  drop constraint route_legs_road_provenance_check,
  add constraint route_legs_road_provenance_check check (
    source <> 'ROAD_PROVIDER' or (
      coalesce(duration_seconds > 0, false)
      and coalesce(road_provider in ('GEOAPIFY', 'OPENROUTESERVICE'), false)
      and coalesce(road_profile in ('drive', 'driving-car'), false)
      and road_observed_at is not null
      and road_geometry is not null
      and coalesce(route_version > 0, false)
      and road_reviewed_at is not null
      and road_reviewed_by is not null
    )
  ),
  drop constraint route_legs_cargo_fit_review_pair_check,
  add constraint route_legs_cargo_fit_review_pair_check check (
    (cargo_fit_reviewed_at is null and cargo_fit_reviewed_by is null and cargo_fit_review_note is null)
    or (cargo_fit_reviewed_at is not null and cargo_fit_reviewed_by is not null)
  );
