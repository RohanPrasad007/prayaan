-- Correct only an assigned Driver's unload before receiver handover. Each
-- revision preserves the previous scalar, item and scale records atomically.
alter table app.load_events add column correction_revision integer not null default 0 check(correction_revision>=0);
alter table app.load_events add column correction_reason text;
create function app.actor_can_correct_unload(p_trip uuid,p_consignment uuid,p_driver uuid)
returns boolean language sql stable as $$
 select app.actor_driver(p_driver)
   and exists(select 1 from app.trips t join app.driver_assignments a on a.trip_id=t.id
     join app.consignments c on c.id=p_consignment
     where t.id=p_trip and t.status='IN_PROGRESS' and a.driver_id=p_driver
       and a.status='ACKNOWLEDGED' and c.status <> 'DELIVERED')
   and not exists(select 1 from app.delivery_handoff_codes h where h.trip_id=p_trip
     and (h.consignment_id=p_consignment or h.consignment_id is null) and h.consumed_at is not null)
$$;
create table app.load_event_corrections (
 id uuid primary key default gen_random_uuid(),
 load_event_id uuid not null references app.load_events(id),
 revision integer not null check(revision>0),
 reason text not null check(length(trim(reason)) between 5 and 1000),
 actor_user_id text not null references better_auth."user"(id),
 previous_snapshot jsonb not null,
 created_at timestamptz not null default now(),
 unique(load_event_id,revision)
);
alter table app.load_event_corrections enable row level security;
grant select,insert on app.load_event_corrections to vt_api;
create policy load_event_corrections_read on app.load_event_corrections for select to vt_api
 using(exists(select 1 from app.load_events e where e.id=load_event_id and app.actor_trip_ok(e.trip_id)));
create policy load_event_corrections_insert on app.load_event_corrections for insert to vt_api
 with check(actor_user_id=app.actor_id() and exists(select 1 from app.load_events e where e.id=load_event_id
   and app.actor_can_correct_unload(e.trip_id,e.consignment_id,e.driver_id)));
create policy load_events_driver_correct on app.load_events for update to vt_api
 using(kind='UNLOAD' and app.actor_can_correct_unload(trip_id,consignment_id,driver_id))
 with check(kind='UNLOAD' and app.actor_can_correct_unload(trip_id,consignment_id,driver_id));
grant update on app.load_event_items,app.load_weight_assessments to vt_api;
create policy load_event_items_correct on app.load_event_items for update to vt_api
 using(exists(select 1 from app.load_events e where e.id=load_event_id and e.kind='UNLOAD'
   and e.correction_revision>0 and app.actor_can_correct_unload(e.trip_id,e.consignment_id,e.driver_id)))
 with check(exists(select 1 from app.load_events e where e.id=load_event_id and e.kind='UNLOAD'
   and e.correction_revision>0 and app.actor_can_correct_unload(e.trip_id,e.consignment_id,e.driver_id)));
create policy load_weight_assessments_correct on app.load_weight_assessments for update to vt_api
 using(exists(select 1 from app.load_events e where e.id=load_event_id and e.kind='UNLOAD'
   and e.correction_revision>0 and app.actor_can_correct_unload(e.trip_id,e.consignment_id,e.driver_id)))
 with check(exists(select 1 from app.load_events e where e.id=load_event_id and e.kind='UNLOAD'
   and e.correction_revision>0 and app.actor_can_correct_unload(e.trip_id,e.consignment_id,e.driver_id)));

create or replace function app.guard_load_event_resolution() returns trigger language plpgsql as $$
begin
  if new.correction_revision is distinct from old.correction_revision then
    if old.kind <> 'UNLOAD' or new.correction_revision <> old.correction_revision + 1
       or not app.actor_can_correct_unload(old.trip_id,old.consignment_id,old.driver_id)
       or new.status not in ('RECORDED','REVIEW_REQUIRED')
       or length(trim(coalesce(new.correction_reason,''))) < 5
       or (to_jsonb(new) - array['actual_weight_kg','actual_package_count','status','variance_note','resolution_note','resolved_by','resolved_at','correction_revision','correction_reason'])
          is distinct from
          (to_jsonb(old) - array['actual_weight_kg','actual_package_count','status','variance_note','resolution_note','resolved_by','resolved_at','correction_revision','correction_reason']) then
      raise exception 'Invalid delivery measurement correction' using errcode = '23514';
    end if;
    insert into app.load_event_corrections(load_event_id,revision,reason,actor_user_id,previous_snapshot)
    values(old.id,new.correction_revision,new.correction_reason,app.actor_id(),
      jsonb_build_object('event',to_jsonb(old),
        'items',(select coalesce(jsonb_agg(to_jsonb(i)),'[]'::jsonb) from app.load_event_items i where i.load_event_id=old.id),
        'weightAssessment',(select to_jsonb(a) from app.load_weight_assessments a where a.load_event_id=old.id)));
    return new;
  end if;
  if new.correction_reason is distinct from old.correction_reason then
    raise exception 'Correction reason requires an audited revision' using errcode = '23514';
  end if;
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

create or replace function app.guard_load_variance_note() returns trigger language plpgsql as $$
begin
 if current_user='vt_api' and new.variance_note is distinct from old.variance_note
    and new.correction_revision = old.correction_revision then
   raise exception 'Driver discrepancy note is immutable' using errcode='23514';
 end if;
 return new;
end $$;
