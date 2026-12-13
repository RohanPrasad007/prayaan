-- Fleet corridor registration uses ON CONFLICT DO UPDATE when an operator
-- refreshes an existing corridor. Allow only its spatial coverage fields to
-- change, and keep the update scoped to an active fleet membership.
grant update (origin_geog,destination_geog,radius_m)
  on app.fleet_service_corridors to vt_api;

create policy fleet_service_corridors_update on app.fleet_service_corridors
  for update to vt_api
  using (app.actor_member(fleet_business_id)
    and app.actor_has_capability(fleet_business_id,'FLEET_OPERATOR'))
  with check (app.actor_member(fleet_business_id)
    and app.actor_has_capability(fleet_business_id,'FLEET_OPERATOR'));
