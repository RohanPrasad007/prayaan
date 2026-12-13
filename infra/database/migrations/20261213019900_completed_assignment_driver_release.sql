-- Buyer receipt callers cannot write Driver rows through runtime RLS. Keep
-- terminal assignment cleanup narrow and atomic, without widening those grants.
create function app.release_completed_assignment(p_assignment uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare a app.driver_assignments; t app.trips; d app.drivers; changed boolean;
begin
 select * into a from app.driver_assignments where id=p_assignment;
 if a.id is null then return false; end if;
 select * into t from app.trips where id=a.trip_id for update;
 if t.status is distinct from 'DELIVERED' then return false; end if;
 select * into a from app.driver_assignments where id=p_assignment for update;
 if a.status is distinct from 'COMPLETED' then return false; end if;
 -- Dispatch also locks the Driver before reserving/assigning another trip.
 select * into d from app.drivers where id=a.driver_id for update;
 update app.resource_reservations set active=false where assignment_id=a.id and active;
 if d.duty_status is distinct from 'on_trip' or exists(
   select 1 from app.driver_assignments other where other.driver_id=d.id
   and other.status in ('PENDING_ACK','ACKNOWLEDGED')
 ) or exists(
   select 1 from app.resource_reservations r join app.driver_assignments other on other.id=r.assignment_id
   where other.driver_id=d.id and r.active
 ) then return false; end if;
 update app.drivers set duty_status='on_duty' where id=d.id and duty_status='on_trip';
 changed:=found;
 if changed then
  insert into app.trip_events(trip_id,actor_user_id,kind,details)
   values(a.trip_id,coalesce(app.actor_id(),'system:completed-assignment-cleanup'),'DRIVER_DUTY_RELEASED',
    jsonb_build_object('driverId',d.id,'assignmentId',a.id,'from','on_trip','to','on_duty',
      'reason','COMPLETED_ASSIGNMENT_CLEANUP'));
 end if;
 return changed;
end $$;
-- Only the assignment trigger and owner-operated audited recovery may call it.
revoke all on function app.release_completed_assignment(uuid) from public,prayaan_api,anon,authenticated,service_role;

create function app.completed_assignment_release() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 perform app.release_completed_assignment(new.id);
 return new;
end $$;
revoke all on function app.completed_assignment_release() from public,prayaan_api,anon,authenticated,service_role;
create trigger completed_assignment_release after update of status on app.driver_assignments
 for each row when (new.status='COMPLETED' and old.status is distinct from new.status)
 execute function app.completed_assignment_release();
