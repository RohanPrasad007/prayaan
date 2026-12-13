-- Explicit recovery of a saved profile-only pickup review; no measurement edits.
create function app.recheck_profile_pickup(p_trip uuid,p_event uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare e app.load_events%rowtype; c app.consignments%rowtype;
 a app.load_weight_assessments%rowtype; v app.vehicles%rowtype; leg record;
 trip_state text; n integer; covered boolean:=false;
begin
 select * into e from app.load_events where id=p_event and trip_id=p_trip;
 if not found or e.kind<>'LOAD' or app.actor_driver(e.driver_id) is distinct from true then
   return jsonb_build_object('code','PICKUP_RECHECK_DENIED','message','Only the assigned Driver can recheck this saved pickup.');
 end if;
 -- Freight locks the order first, matching normal pickup lock order.
 if app.lock_driver_pickup_freight_ready(p_trip,e.consignment_id) is distinct from true
    or app.direct_bank_pickup_ready(e.consignment_id) is distinct from true then
   return jsonb_build_object('code','FREIGHT_NOT_ACCEPTED','message','Current freight and required bank credit must remain confirmed.');
 end if;
 select status into trip_state from app.trips where id=p_trip for update;
 if trip_state is distinct from 'ACKNOWLEDGED' or exists(select 1 from app.trip_events where trip_id=p_trip and kind='TRIP_STARTED') then
   return jsonb_build_object('code','PICKUP_RECHECK_CLOSED','message','Saved pickup can be rechecked only before departure. Ask Fleet to resolve a review after departure.');
 end if;
 if not exists(select 1 from app.drivers where id=e.driver_id and status='ACTIVE' and kyc_status='APPROVED') then
   return jsonb_build_object('code','PICKUP_RECHECK_DENIED','message','Current active Driver approval is required.');
 end if;
 select count(*) into n from app.driver_assignments where trip_id=p_trip and status in ('PENDING_ACK','ACKNOWLEDGED');
 if n<>1 or not exists(select 1 from app.driver_assignments where trip_id=p_trip and driver_id=e.driver_id and status='ACKNOWLEDGED') then
   return jsonb_build_object('code','PICKUP_RECHECK_DENIED','message','One current acknowledged assignment for this Driver is required.');
 end if;
 select * into e from app.load_events where id=p_event and trip_id=p_trip for update;
 select * into a from app.load_weight_assessments where load_event_id=e.id;
 if a.baseline_kind is distinct from 'PROFILE_ALLOWANCE' or a.classification is distinct from 'NO_BASELINE' then
   return jsonb_build_object('code','PICKUP_REVIEW_STILL_REQUIRED','message','This review is not a profile-allowance-only pickup. Ask Fleet to review it.');
 end if;
 if e.status='RECORDED' then return jsonb_build_object('eventId',e.id,'status','RECORDED','rechecked',false); end if;
 if e.status<>'REVIEW_REQUIRED' or e.resolved_at is not null then
   return jsonb_build_object('code','PICKUP_RECHECK_CLOSED','message','This pickup review has already changed. Refresh its recorded state.');
 end if;
 select * into c from app.consignments where id=e.consignment_id for update;
 if not exists(select 1 from app.trip_consignments where trip_id=p_trip and consignment_id=c.id)
    or c.status<>'ASSIGNED' or c.is_cargo_ready is distinct from true
    or c.cargo_measurement_source is null or c.cargo_measurement_source not in ('SELLER_PROFILE_CONFIRMED','SELLER_SHIPMENT_PACKING_CONFIRMED')
    or c.weight_kg is distinct from e.planned_weight_kg
    or c.weight_kg is distinct from a.baseline_weight_kg
    or c.package_count is distinct from e.planned_package_count then
   return jsonb_build_object('code','PICKUP_REVIEW_STILL_REQUIRED','message','The saved pickup no longer matches current staged profile cargo. Ask Fleet to review it.');
 end if;
 if a.measured_weight_kg is distinct from e.actual_weight_kg or length(trim(coalesce(e.variance_note,'')))>0 then
   return jsonb_build_object('code','PICKUP_REVIEW_STILL_REQUIRED','message','Saved assessment or discrepancy note needs Fleet review. No measurement was changed.');
 end if;
 if e.actual_weight_kg<=0 or e.actual_weight_kg>c.weight_kg
    or e.actual_package_count<=0 or e.actual_package_count is distinct from c.package_count then
   return jsonb_build_object('code','PICKUP_REVIEW_STILL_REQUIRED','message','Saved weight or package count needs Fleet review. Recheck never changes measurements.');
 end if;
 if not exists(select 1 from app.order_items where order_id=c.order_id and seller_business_id=c.seller_business_id)
    or (select count(*) from app.load_event_items where load_event_id=e.id)<>(select count(*) from app.order_items where order_id=c.order_id and seller_business_id=c.seller_business_id)
    or exists(select 1 from app.order_items i left join app.load_event_items x on x.order_item_id=i.id and x.load_event_id=e.id
      where i.order_id=c.order_id and i.seller_business_id=c.seller_business_id
        and (x.actual_quantity is distinct from i.quantity or x.planned_quantity is distinct from i.quantity)) then
   return jsonb_build_object('code','PICKUP_REVIEW_STILL_REQUIRED','message','Saved item quantities do not match the order. Fleet review is still required.');
 end if;
 if not exists(select 1 from app.evidence_records where id=e.evidence_id and trip_id=p_trip and driver_id=e.driver_id and kind='LOADING')
    or not exists(select 1 from app.pickup_handoff_codes where trip_id=p_trip and consignment_id=c.id
      and consumed_at is not null and revoked_at is null and verified_by_driver_id=e.driver_id) then
   return jsonb_build_object('code','PICKUP_RECHECK_DENIED','message','Original loading evidence and verified Seller handover are required.');
 end if;
 select x.* into v from app.vehicles x join app.driver_assignments d on d.vehicle_id=x.id
   where d.trip_id=p_trip and d.driver_id=e.driver_id and d.status='ACKNOWLEDGED' for update of x;
 if v.id is null then return jsonb_build_object('code','PICKUP_RECHECK_DENIED','message','Current vehicle assignment is unavailable.'); end if;
 for leg in
   select l.id,l.cargo_fit_reviewed_at,l.cargo_fit_reviewed_by,bool_or(q.id=c.id) as contains_cargo,
     bool_and(coalesce(q.weight_kg>0 and q.volume_m3>0,false)) as complete,
     sum(case when q.id=c.id then e.actual_weight_kg else greatest(q.weight_kg,coalesce(x.actual_weight_kg,q.weight_kg)) end) as weight,
     sum(q.volume_m3) as volume,sum(coalesce(q.package_equivalent,0)) as packages
   from app.route_legs l join app.trip_leg_consignments lc on lc.leg_id=l.id
   join app.consignments q on q.id=lc.consignment_id
   left join app.load_events x on x.trip_id=l.trip_id and x.consignment_id=q.id and x.kind='LOAD'
   where l.trip_id=p_trip group by l.id order by l.sequence
 loop
   covered:=covered or leg.contains_cargo;
   if leg.complete is distinct from true or leg.cargo_fit_reviewed_at is null or leg.cargo_fit_reviewed_by is null
      or v.payload_kg is null or v.volume_m3 is null or leg.weight<=0 or leg.volume<=0
      or leg.weight>v.payload_kg or leg.volume>v.volume_m3
      or (leg.packages>0 and (v.package_capacity is null or leg.packages>v.package_capacity)) then
     return jsonb_build_object('code','PICKUP_REVIEW_STILL_REQUIRED','message','Current route capacity or physical-fit review needs Fleet attention.');
   end if;
 end loop;
 if not covered then return jsonb_build_object('code','PICKUP_REVIEW_STILL_REQUIRED','message','This cargo needs a reviewed route before reassessment.'); end if;
 update app.load_events set status='RECORDED' where id=e.id;
 update app.trips set version=version+1 where id=p_trip;
 insert into app.trip_events(trip_id,actor_user_id,kind,details) values(p_trip,app.actor_id(),'PICKUP_PROFILE_RECHECKED',
   jsonb_build_object('loadEventId',e.id,'previousStatus',e.status,'status','RECORDED','firstMeasurementAccepted',true,
     'actualWeightKg',e.actual_weight_kg,'actualPackages',e.actual_package_count,'baselineKind',a.baseline_kind));
 insert into app.outbox_events(kind,aggregate_id,payload) values('LOAD_RECORDED',e.consignment_id,jsonb_build_object('tripId',p_trip,'loadEventId',e.id));
 return jsonb_build_object('eventId',e.id,'status','RECORDED','rechecked',true);
end $$;
revoke all on function app.recheck_profile_pickup(uuid,uuid) from public;
grant execute on function app.recheck_profile_pickup(uuid,uuid) to prayaan_api;
