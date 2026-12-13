-- A SELECT FOR UPDATE also applies UPDATE RLS. Drivers may read assigned
-- vehicles but cannot edit them; lock only their exact pickup vehicle through
-- this narrow helper instead of granting Driver vehicle-update access.
create function app.lock_driver_pickup_vehicle(p_trip uuid,p_consignment uuid)
returns table(id uuid,payload_kg numeric,volume_m3 numeric,package_capacity numeric)
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 perform t.id from app.trips t
 join app.driver_assignments a on a.trip_id=t.id
 join app.trip_consignments tc on tc.trip_id=t.id
 join app.consignments c on c.id=tc.consignment_id
 where t.id=p_trip and t.status in ('ACKNOWLEDGED','IN_PROGRESS')
 and a.status='ACKNOWLEDGED' and app.actor_driver(a.driver_id)
 and c.id=p_consignment and c.status='ASSIGNED'
 for update of t;
 if not found then return; end if;
 return query select v.id,v.payload_kg,v.volume_m3,v.package_capacity
 from app.driver_assignments a join app.vehicles v on v.id=a.vehicle_id
 join app.trip_consignments tc on tc.trip_id=a.trip_id
 join app.consignments c on c.id=tc.consignment_id
 where a.trip_id=p_trip and a.status='ACKNOWLEDGED' and app.actor_driver(a.driver_id)
 and c.id=p_consignment and c.status='ASSIGNED'
 for update of v;
end $$;
revoke all on function app.lock_driver_pickup_vehicle(uuid,uuid) from public;
grant execute on function app.lock_driver_pickup_vehicle(uuid,uuid) to prayaan_api;
