-- Extend the existing audited measurement correction transaction to a Driver's
-- current, uncompleted pickup. Never reopen custody after cargo is in transit.
create function app.actor_can_correct_load(p_trip uuid,p_consignment uuid,p_driver uuid)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 select app.actor_driver(p_driver)
 and exists(select 1 from app.trips t join app.driver_assignments a on a.trip_id=t.id
   join app.trip_consignments tc on tc.trip_id=t.id join app.consignments c on c.id=tc.consignment_id
   where t.id=p_trip and t.status in ('ACKNOWLEDGED','IN_PROGRESS')
   and a.status='ACKNOWLEDGED' and a.driver_id=p_driver and c.id=p_consignment and c.status='ASSIGNED')
 and exists(select 1 from app.pickup_handoff_codes h where h.trip_id=p_trip and h.consignment_id=p_consignment
   and h.consumed_at is not null and h.revoked_at is null and h.verified_by_driver_id=p_driver)
 and not exists(select 1 from app.trip_events e where e.trip_id=p_trip and e.kind='POOL_STOP_COMPLETED'
   and e.details->>'consignmentId'=p_consignment::text)
$$;
create function app.actor_can_correct_measurement(p_kind text,p_trip uuid,p_consignment uuid,p_driver uuid)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 select case p_kind when 'LOAD' then app.actor_can_correct_load(p_trip,p_consignment,p_driver)
 when 'UNLOAD' then app.actor_can_correct_unload(p_trip,p_consignment,p_driver) else false end
$$;
revoke all on function app.actor_can_correct_load(uuid,uuid,uuid),app.actor_can_correct_measurement(text,uuid,uuid,uuid) from public;
grant execute on function app.actor_can_correct_load(uuid,uuid,uuid),app.actor_can_correct_measurement(text,uuid,uuid,uuid) to prayaan_api;

drop policy load_events_driver_correct on app.load_events;
create policy load_events_driver_correct on app.load_events for update to prayaan_api
 using(app.actor_can_correct_measurement(kind,trip_id,consignment_id,driver_id))
 with check(app.actor_can_correct_measurement(kind,trip_id,consignment_id,driver_id));
drop policy load_event_corrections_insert on app.load_event_corrections;
create policy load_event_corrections_insert on app.load_event_corrections for insert to prayaan_api
 with check(pg_trigger_depth()>0 and actor_user_id=app.actor_id() and exists(select 1 from app.load_events e where e.id=load_event_id
   and app.actor_can_correct_measurement(e.kind,e.trip_id,e.consignment_id,e.driver_id)));

drop policy load_event_items_correct on app.load_event_items;
create policy load_event_items_correct on app.load_event_items for update to prayaan_api using(exists(select 1 from app.load_events e where e.id=load_event_id
   and exists(select 1 from app.load_event_corrections h where h.load_event_id=e.id and h.revision=e.correction_revision and h.transaction_id=txid_current())
   and app.actor_can_correct_measurement(e.kind,e.trip_id,e.consignment_id,e.driver_id))) with check(exists(select 1 from app.load_events e where e.id=load_event_id
   and exists(select 1 from app.load_event_corrections h where h.load_event_id=e.id and h.revision=e.correction_revision and h.transaction_id=txid_current())
   and app.actor_can_correct_measurement(e.kind,e.trip_id,e.consignment_id,e.driver_id)));

drop policy load_weight_assessments_correct on app.load_weight_assessments;
create policy load_weight_assessments_correct on app.load_weight_assessments for update to prayaan_api using(exists(select 1 from app.load_events e where e.id=load_event_id
   and exists(select 1 from app.load_event_corrections h where h.load_event_id=e.id and h.revision=e.correction_revision and h.transaction_id=txid_current())
   and app.actor_can_correct_measurement(e.kind,e.trip_id,e.consignment_id,e.driver_id))) with check(exists(select 1 from app.load_events e where e.id=load_event_id
   and exists(select 1 from app.load_event_corrections h where h.load_event_id=e.id and h.revision=e.correction_revision and h.transaction_id=txid_current())
   and app.actor_can_correct_measurement(e.kind,e.trip_id,e.consignment_id,e.driver_id)));

create or replace function app.guard_load_event_resolution() returns trigger language plpgsql set search_path=pg_catalog,pg_temp as $$
begin
  if new.correction_revision is distinct from old.correction_revision then
    if new.correction_revision <> old.correction_revision + 1
       or not app.actor_can_correct_measurement(old.kind,old.trip_id,old.consignment_id,old.driver_id)
       or new.status not in ('RECORDED','REVIEW_REQUIRED')
       or length(trim(coalesce(new.correction_reason,''))) < 5
       or (to_jsonb(new) - array['actual_weight_kg','actual_package_count','status','variance_note','resolution_note','resolved_by','resolved_at','correction_revision','correction_reason'])
          is distinct from
          (to_jsonb(old) - array['actual_weight_kg','actual_package_count','status','variance_note','resolution_note','resolved_by','resolved_at','correction_revision','correction_reason']) then
      raise exception 'Invalid measurement correction' using errcode = '23514';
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
  if current_user = 'prayaan_api' then
    if not app.actor_trip_owner(old.trip_id) or old.status <> 'REVIEW_REQUIRED' or new.status <> 'RESOLVED'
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
