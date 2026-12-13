alter table app.load_events drop constraint load_events_status_check;
alter table app.load_events add constraint load_events_status_check
  check (status in ('RECORDED','REVIEW_REQUIRED','RESOLVED'));
alter table app.load_events add column resolution_note text;
alter table app.load_events add column resolved_by text references better_auth."user"(id);
alter table app.load_events add column resolved_at timestamptz;
alter table app.load_events add constraint load_event_resolution_complete check (
  (status = 'RESOLVED' and resolution_note is not null and resolved_by is not null and resolved_at is not null)
  or (status <> 'RESOLVED' and resolution_note is null and resolved_by is null and resolved_at is null)
);

drop policy load_events_write on app.load_events;
create policy load_events_owner_resolve on app.load_events for update to vt_api
  using (app.actor_trip_owner(trip_id))
  with check (app.actor_trip_owner(trip_id));

create function app.guard_load_event_resolution() returns trigger language plpgsql as $$
begin
  if current_user = 'vt_api' then
    if old.status <> 'REVIEW_REQUIRED' or new.status <> 'RESOLVED'
       or new.resolved_by is distinct from nullif(current_setting('app.actor_user_id', true),'')
       or new.resolved_at is null
       or new.resolution_note is null
       or new.id is distinct from old.id
       or new.trip_id is distinct from old.trip_id
       or new.consignment_id is distinct from old.consignment_id
       or new.driver_id is distinct from old.driver_id
       or new.kind is distinct from old.kind
       or new.planned_weight_kg is distinct from old.planned_weight_kg
       or new.actual_weight_kg is distinct from old.actual_weight_kg
       or new.planned_package_count is distinct from old.planned_package_count
       or new.actual_package_count is distinct from old.actual_package_count
       or new.evidence_id is distinct from old.evidence_id
       or new.created_at is distinct from old.created_at then
      raise exception 'Invalid load event resolution' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger load_event_resolution_guard before update on app.load_events
  for each row execute function app.guard_load_event_resolution();
