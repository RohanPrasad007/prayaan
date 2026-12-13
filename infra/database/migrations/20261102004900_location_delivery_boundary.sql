-- Offline driver pings may arrive after delivery, but must have been captured
-- while the trip was active. Retention is seven days from capture, not upload.
update app.driver_location_pings
set expires_at=captured_at+interval '168 hours'
where expires_at>captured_at+interval '168 hours';
alter table app.driver_location_pings alter column expires_at drop default;
alter table app.driver_location_pings add constraint driver_location_capture_retention
  check (expires_at<=captured_at+interval '168 hours') not valid;
alter table app.driver_location_pings validate constraint driver_location_capture_retention;

drop policy driver_location_create on app.driver_location_pings;
create policy driver_location_create on app.driver_location_pings for insert to vt_api
  with check (app.actor_driver(driver_id) and exists (
    select 1 from app.driver_assignments a join app.trips t on t.id=a.trip_id
    where a.trip_id=driver_location_pings.trip_id and a.driver_id=driver_location_pings.driver_id
      and a.status in ('ACKNOWLEDGED','COMPLETED')
      and t.status in ('IN_PROGRESS','DELIVERY_PENDING_CONFIRMATION','DELIVERED')
      and driver_location_pings.captured_at >= a.acknowledged_at
      and (t.status='IN_PROGRESS' or exists (
        select 1 from app.trip_events e where e.trip_id=t.id
          and e.kind='DELIVERY_SUBMITTED'
          and driver_location_pings.captured_at<=e.created_at
      ))
  ));
