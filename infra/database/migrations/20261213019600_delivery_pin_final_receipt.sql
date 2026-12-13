-- Immutable completion witness; only the guarded receipt function can insert.
create table app.delivery_pin_receipts (
 handoff_id uuid primary key references app.delivery_handoff_codes(id),
 trip_id uuid not null references app.trips(id),
 consignment_id uuid not null unique references app.consignments(id),
 buyer_issued_by text not null references better_auth."user"(id),
 verified_by_driver_id uuid not null references app.drivers(id),
 evidence_id uuid not null references app.evidence_records(id),
 received_at timestamptz not null,
 finalized_at timestamptz not null default now(),
 recorded_tx bigint not null default txid_current(),
 reconciliation_review jsonb
);
alter table app.delivery_pin_receipts enable row level security;
revoke all on app.delivery_pin_receipts from public,prayaan_api;
grant select on app.delivery_pin_receipts to prayaan_api;
create policy delivery_pin_receipt_read on app.delivery_pin_receipts for select to prayaan_api
 using(app.actor_consignment_buyer(consignment_id) or app.actor_trip_driver(trip_id) or app.actor_trip_owner(trip_id) or app.platform_role() is not null);
do $$ declare r text; begin foreach r in array array['anon','authenticated'] loop
 if exists(select 1 from pg_roles where rolname=r) then execute format('revoke all on app.delivery_pin_receipts from %I',r); end if;
end loop; end $$;

-- A verified Buyer-issued PIN is the receipt decision. Driver requests gain no
-- general permission to update Buyer orders, resource state or receipt history.
create function app.finalize_delivery_pin(p_trip uuid,p_cargo uuid,p_handoff uuid,p_review jsonb default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare t app.trips; c app.consignments; h app.delivery_handoff_codes;
 actor text:=app.actor_id(); driver_user text; reconciled boolean:=p_review is not null;
 prepared jsonb; ready boolean; trip_status text; details jsonb;
begin
 select * into t from app.trips where id=p_trip for update;
 select * into c from app.consignments where id=p_cargo for update;
 select * into h from app.delivery_handoff_codes where id=p_handoff and trip_id=p_trip for update;
 if t.id is null or c.id is null or h.id is null
  or not exists(select 1 from app.trip_consignments where trip_id=p_trip and consignment_id=p_cargo)
  or (h.consignment_id is distinct from p_cargo and not(h.consignment_id is null and
    (select count(*) from app.trip_consignments where trip_id=p_trip)=1))
  or h.consumed_at is null or h.revoked_at is not null or h.verified_evidence_id is null then
  raise exception 'DELIVERY_RECEIPT_REQUIRED' using errcode='23514';
 end if;
 select d.auth_user_id into driver_user from app.drivers d where d.id=h.verified_by_driver_id;
 if reconciled then
  if app.platform_role() is distinct from 'SUPER_ADMIN' or p_review->>'reviewed' is distinct from 'true'
   or p_review->>'disputed' is distinct from 'false' or length(btrim(coalesce(p_review->>'reason','')))<20
   or length(btrim(coalesce(p_review->>'reviewEvidence','')))<10
   or p_review->>'expectedEvidenceId' is distinct from h.verified_evidence_id::text then
   raise exception 'DELIVERY_RECONCILIATION_REVIEW_REQUIRED' using errcode='42501';
  end if;
 elsif driver_user is distinct from actor then
  raise exception 'DELIVERY_DRIVER_REQUIRED' using errcode='42501';
 end if;
 if not exists(select 1 from app.driver_assignments a where a.trip_id=p_trip
   and a.driver_id=h.verified_by_driver_id and a.status in('ACKNOWLEDGED','COMPLETED')) then
  raise exception 'DELIVERY_DRIVER_REQUIRED' using errcode='42501';
 end if;
 -- Repeat reads return the exact persisted result, without another audit/event.
 if c.status='DELIVERED' then
  return jsonb_build_object('tripId',p_trip,'consignmentId',p_cargo,'tripStatus',t.status,
   'consignmentStatus',c.status,'status','DELIVERED','codeVerified',true,'buyerSignoffRequired',false,
   'proofOfDeliveryId',h.verified_evidence_id,'receiptId',h.id,'receivedAt',h.consumed_at,'replayed',true);
 end if;
 if c.status<>'DELIVERY_PENDING_CONFIRMATION' or t.status not in('IN_PROGRESS','DELIVERY_PENDING_CONFIRMATION') then
  raise exception 'INVALID_DELIVERY_STATE' using errcode='23514';
 end if;
 if not exists(select 1 from app.orders o join app.business_memberships m on m.business_id=o.buyer_business_id
   where o.id=c.order_id and m.auth_user_id=h.issued_by_auth_user_id and m.status='ACTIVE') then
  raise exception 'DELIVERY_BUYER_REQUIRED' using errcode='42501';
 end if;
 if not reconciled and h.consumed_at<>transaction_timestamp() then
  raise exception 'LEGACY_RECEIPT_RECONCILIATION_REQUIRED' using errcode='23514';
 end if;
 if exists(select 1 from app.delivery_handoff_codes other where other.trip_id=p_trip and other.id<>h.id
   and other.consumed_at is not null and other.revoked_at is null
   and (other.consignment_id=p_cargo or(other.consignment_id is null and (select count(*) from app.trip_consignments where trip_id=p_trip)=1))) then
  raise exception 'DELIVERY_RECEIPT_AMBIGUOUS' using errcode='23514';
 end if;
 if reconciled and (p_review->>'expectedTripVersion' is distinct from t.version::text
    or p_review->>'expectedCargoVersion' is distinct from c.version::text) then
  raise exception 'STALE_DELIVERY_RECONCILIATION' using errcode='23514';
 end if;
 if exists(select 1 from app.trip_exceptions where trip_id=p_trip and status='OPEN')
   or exists(select 1 from app.trip_change_approvals x join app.driver_assignments a on a.id=x.assignment_id
    where x.trip_id=p_trip and x.status in('PENDING','REJECTED') and a.status='ACKNOWLEDGED') then
  raise exception 'DELIVERY_REVIEW_REQUIRED' using errcode='23514';
 end if;
 if not exists(select 1 from app.driver_assignments where trip_id=p_trip and driver_id=h.verified_by_driver_id and status='ACKNOWLEDGED') then
  raise exception 'DELIVERY_DRIVER_REQUIRED' using errcode='42501';
 end if;
 if not exists(select 1 from app.evidence_records e join app.media_assets m on m.id=e.media_asset_id and m.status='READY'
   where e.id=h.verified_evidence_id and e.trip_id=p_trip and e.driver_id=h.verified_by_driver_id and e.kind='DELIVERY') then
  raise exception 'DELIVERY_EVIDENCE_NOT_READY' using errcode='23514';
 end if;
 -- A reviewed historical repair may inspect evidence in the original Driver's
 -- scope, only inside this super-admin guarded function. Restore the caller.
 if reconciled then perform set_config('app.actor_user_id',driver_user,true); end if;
 ready:=app.consignment_delivery_receipt_ready(p_trip,p_cargo);
 if reconciled then perform set_config('app.actor_user_id',actor,true); end if;
 if not coalesce(ready,false) then raise exception 'DELIVERY_EVIDENCE_NOT_READY' using errcode='23514'; end if;
 if exists(select 1 from app.consignment_split_plans where consignment_id=p_cargo and status='ACTIVE') then
  if exists(select 1 from app.consignment_split_drops d join app.consignment_split_plans p on p.id=d.plan_id
    where p.consignment_id=p_cargo and p.status='ACTIVE' and not exists(
      select 1 from app.split_drop_handoffs signed where signed.split_drop_id=d.id and signed.trip_id=p_trip
        and signed.consumed_at is not null and signed.revoked_at is null)) then
   raise exception 'SPLIT_RECEIPTS_INCOMPLETE' using errcode='23514';
  end if;
 elsif exists(select 1 from app.pool_route_revisions where trip_id=p_trip) then
  select e.details into prepared from app.trip_events e where e.trip_id=p_trip and e.kind='POOL_STOP_PREPARED'
    and e.details->>'consignmentId'=p_cargo::text order by e.created_at desc,e.id desc limit 1;
  if prepared->>'evidenceId' is distinct from h.verified_evidence_id::text then
   raise exception 'DELIVERY_PROOF_MISMATCH' using errcode='23514';
  end if;
  if not exists(select 1 from app.trip_events e where e.trip_id=p_trip and e.kind='POOL_STOP_COMPLETED'
    and e.details->>'stopId'=prepared->>'stopId') then
   -- Never advance a historical route silently during reconciliation.
   if reconciled then raise exception 'DELIVERY_STOP_REVIEW_REQUIRED' using errcode='23514'; end if;
   if exists(select 1 from app.route_stops previous join app.route_stops selected on selected.id::text=prepared->>'stopId'
     where previous.trip_id=p_trip and previous.sequence<selected.sequence and not exists(
       select 1 from app.trip_events done where done.trip_id=p_trip and done.kind='POOL_STOP_COMPLETED'
         and done.details->>'stopId'=previous.id::text)) then
    raise exception 'STOP_SEQUENCE_REQUIRED' using errcode='23514';
   end if;
   insert into app.trip_events(trip_id,actor_user_id,kind,details) values(p_trip,actor,'POOL_STOP_COMPLETED',prepared);
  end if;
 end if;
 insert into app.delivery_pin_receipts(handoff_id,trip_id,consignment_id,buyer_issued_by,verified_by_driver_id,evidence_id,received_at,reconciliation_review)
  values(h.id,p_trip,p_cargo,h.issued_by_auth_user_id,h.verified_by_driver_id,h.verified_evidence_id,h.consumed_at,p_review);
 if reconciled then perform set_config('app.actor_user_id',driver_user,true); end if;
 update app.consignments set status='DELIVERED',version=version+1 where id=p_cargo;
 if reconciled then perform set_config('app.actor_user_id',actor,true); end if;

 update app.orders o set status='DELIVERED',version=version+1 where o.id=c.order_id and o.status<>'DELIVERED'
   and not exists(select 1 from app.consignments other where other.order_id=o.id and other.status<>'DELIVERED');
 details:=jsonb_build_object('consignmentId',p_cargo,'receiptMethod','BUYER_PIN','handoffId',h.id,
   'evidenceId',h.verified_evidence_id,'verifiedByDriverId',h.verified_by_driver_id,'verifiedByUserId',driver_user,
   'buyerIssuedBy',h.issued_by_auth_user_id,'handoffVerifiedAt',h.consumed_at);
 if reconciled then details:=details||jsonb_build_object('reconciledBy',actor,'review',p_review); end if;
 insert into app.trip_events(trip_id,actor_user_id,kind,details)
   values(p_trip,h.issued_by_auth_user_id,'CONSIGNMENT_DELIVERY_CONFIRMED',details);
 if reconciled then insert into app.trip_events(trip_id,actor_user_id,kind,details)
   values(p_trip,actor,'DELIVERY_RECEIPT_RECONCILED',details); end if;
 insert into app.outbox_events(kind,aggregate_id,payload) values('CONSIGNMENT_DELIVERED',p_cargo,
   jsonb_build_object('tripId',p_trip,'orderId',c.order_id,'receiptMethod','BUYER_PIN'));
 insert into app.outbox_events(kind,aggregate_id,payload,created_at) values('E_POD_GENERATION_REQUESTED',p_cargo,
   jsonb_build_object('tripId',p_trip),clock_timestamp());
 if not exists(select 1 from app.trip_consignments tc join app.consignments cargo on cargo.id=tc.consignment_id
    where tc.trip_id=p_trip and cargo.status<>'DELIVERED') then
  trip_status:='DELIVERED';
  update app.trips set status='DELIVERED',version=version+1 where id=p_trip;
  update app.drivers set duty_status='on_duty' where duty_status='on_trip' and id in
    (select driver_id from app.driver_assignments where trip_id=p_trip and status='ACKNOWLEDGED');
  update app.driver_assignments set status='COMPLETED' where trip_id=p_trip and status='ACKNOWLEDGED';
  update app.resource_reservations set active=false where assignment_id in(select id from app.driver_assignments where trip_id=p_trip);
  insert into app.trip_events(trip_id,actor_user_id,kind,details) values(p_trip,h.issued_by_auth_user_id,'DELIVERY_CONFIRMED',jsonb_build_object('receiptMethod','BUYER_PIN'));
  insert into app.outbox_events(kind,aggregate_id) values('TRIP_DELIVERED',p_trip);
 else
  trip_status:=t.status;
  update app.trips set version=version+1 where id=p_trip;
 end if;
 return jsonb_build_object('tripId',p_trip,'consignmentId',p_cargo,'tripStatus',trip_status,
   'consignmentStatus','DELIVERED','status','DELIVERED','codeVerified',true,'buyerSignoffRequired',false,
   'proofOfDeliveryId',h.verified_evidence_id,'receiptId',h.id,'receivedAt',h.consumed_at,'replayed',false);
end $$;
revoke all on function app.finalize_delivery_pin(uuid,uuid,uuid,jsonb) from public;
grant execute on function app.finalize_delivery_pin(uuid,uuid,uuid,jsonb) to prayaan_api;
do $$ declare r text; begin foreach r in array array['anon','authenticated'] loop
 if exists(select 1 from pg_roles where rolname=r) then execute format('revoke all on function app.finalize_delivery_pin(uuid,uuid,uuid,jsonb) from %I',r); end if;
end loop; end $$;


create or replace function app.guard_split_parent_completion() returns trigger language plpgsql set search_path=pg_catalog,pg_temp as $$
declare p app.consignment_split_plans; tid uuid; last_drop uuid;
begin
 select * into p from app.consignment_split_plans where consignment_id=new.id and status='ACTIVE';
 if p.id is null then return new; end if;
 if old.status='DELIVERED' and new.status is distinct from old.status then
  raise exception 'Confirmed split delivery history is immutable' using errcode='23514';
 end if;
 if new.status='DELIVERED' and old.status is distinct from new.status and not exists(
  select 1 from app.delivery_pin_receipts r join app.delivery_handoff_codes h on h.id=r.handoff_id
  where r.consignment_id=new.id and r.recorded_tx=txid_current() and h.consumed_at is not null
    and h.revoked_at is null and app.actor_driver(h.verified_by_driver_id)) then
  raise exception 'Final split completion requires an atomically finalized Buyer PIN receipt' using errcode='42501';
 end if;
 if new.status is distinct from old.status and new.status in('DELIVERY_PENDING_CONFIRMATION','DELIVERED') then
  select trip_id into tid from app.trip_consignments where consignment_id=new.id;
  select id into last_drop from app.consignment_split_drops where plan_id=p.id order by sequence desc limit 1;
  if tid is null or not app.consignment_delivery_receipt_ready(tid,new.id)
    or exists(select 1 from app.consignment_split_drops d where d.plan_id=p.id
      and (new.status='DELIVERED' or d.id<>last_drop) and not exists(select 1 from app.split_drop_handoffs h
        where h.trip_id=tid and h.split_drop_id=d.id and h.consumed_at is not null and h.revoked_at is null)) then
    raise exception 'Parent completion requires every applicable drop receipt and balanced actual cargo' using errcode='23514';
  end if;
 end if;
 if p.approved_at<>transaction_timestamp() and (new.destination is distinct from old.destination or (
   (new.weight_kg,new.volume_m3,new.package_count) is distinct from (old.weight_kg,old.volume_m3,old.package_count)
   and not exists(select 1 from app.trip_consignments where consignment_id=new.id))) then
  raise exception 'Reapprove explicit split allocations before changing planned cargo or gates' using errcode='23514';
 end if;
 return new;
end $$;
