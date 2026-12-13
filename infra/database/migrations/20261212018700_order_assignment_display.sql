-- Minimal shipment-party display projection; never widen private roster RLS.
create function app.order_assignment_display(cargo_ids uuid[])
returns table(consignment_id uuid,id uuid,trip_id uuid,driver_id uuid,vehicle_id uuid,
  status text,created_at timestamptz,vehicle_registration text,driver_name text)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select c.id,a.id,a.trip_id,a.driver_id,a.vehicle_id,a.status,a.created_at,
    v.registration_number,d.full_name
  from app.consignments c
  join app.trip_consignments tc on tc.consignment_id=c.id
  join app.trips t on t.id=tc.trip_id
  join app.driver_assignments a on a.trip_id=t.id
  left join app.vehicles v on v.id=a.vehicle_id and v.owner_business_id=t.owner_business_id
  left join app.drivers d on d.id=a.driver_id and d.owner_business_id=t.owner_business_id
  where c.id=any(cargo_ids) and app.actor_id() is not null
    and (app.actor_order_buyer(c.order_id) or app.actor_member(c.seller_business_id)
      or app.actor_trip_owner(t.id) or app.actor_trip_driver(t.id))
$$;
revoke all on function app.order_assignment_display(uuid[]) from public,anon,authenticated,service_role;
grant execute on function app.order_assignment_display(uuid[]) to prayaan_api;
