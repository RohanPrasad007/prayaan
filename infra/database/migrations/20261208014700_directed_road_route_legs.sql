-- Additive route provenance. Existing DEMO legs remain readable during the client migration.
alter table app.route_legs
  add column duration_seconds integer,
  add column road_provider text,
  add column road_profile text,
  add column road_observed_at timestamptz,
  add column road_geometry jsonb,
  add column route_version integer,
  add column road_reviewed_at timestamptz,
  add column road_reviewed_by text references better_auth."user"(id),
  add column road_review_note text;

alter table app.route_legs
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
      and coalesce(length(btrim(road_review_note)) >= 20, false)
    )
  );
