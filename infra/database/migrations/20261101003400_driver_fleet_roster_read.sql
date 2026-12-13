-- A bound driver may inspect the fleet's vehicle roster when recording a
-- simulated vehicle replacement. Fleet-only mutation remains unchanged.
drop policy if exists vehicles_read on app.vehicles;
create policy vehicles_read on app.vehicles for select to vt_api
  using (app.actor_member(owner_business_id)
    or app.actor_vehicle_reachable(vehicles.id)
    or exists (select 1 from app.drivers d
      where d.auth_user_id=app.actor_id() and d.status='ACTIVE'
        and d.owner_business_id=vehicles.owner_business_id));
