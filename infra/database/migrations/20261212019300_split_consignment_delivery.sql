-- Explicit Buyer-approved delivery allocations. Existing whole consignments keep
-- their original rows, unique aggregate measurements and receipt history.
create table app.consignment_split_plans (
 id uuid primary key default gen_random_uuid(),
 consignment_id uuid not null references app.consignments(id),
 order_id uuid not null references app.orders(id),
 buyer_business_id uuid not null references app.businesses(id),
 version integer not null check(version>0),
 status text not null check(status in ('ACTIVE','SUPERSEDED')),
 approved_by text not null references better_auth."user"(id),
 approved_at timestamptz not null default now(),
 source_consignment_version integer not null,
 source_snapshot jsonb not null check(jsonb_typeof(source_snapshot)='object'),
 unique(consignment_id,version)
);
create unique index one_active_split_plan on app.consignment_split_plans(consignment_id) where status='ACTIVE';
create table app.consignment_split_drops (
 id uuid primary key default gen_random_uuid(),
 plan_id uuid not null references app.consignment_split_plans(id),
 sequence integer not null check(sequence between 0 and 3),
 address jsonb not null,
 planned_weight_kg numeric(17,3) not null check(planned_weight_kg>0),
 planned_volume_m3 numeric(20,6) not null check(planned_volume_m3>0),
 planned_package_count integer not null check(planned_package_count between 0 and 1000000),
 items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items)>0),
 unique(plan_id,sequence)
);
alter table app.route_stops add column split_drop_id uuid references app.consignment_split_drops(id);
create unique index one_route_stop_per_split_drop on app.route_stops(split_drop_id) where split_drop_id is not null;
alter table app.load_events add column split_drop_id uuid references app.consignment_split_drops(id);
alter table app.load_events add constraint only_split_unloads check(split_drop_id is null or kind='UNLOAD');
alter table app.load_events drop constraint load_events_trip_id_consignment_id_kind_key;
create unique index whole_load_event_unique on app.load_events(trip_id,consignment_id,kind) where split_drop_id is null;
create unique index split_unload_event_unique on app.load_events(trip_id,split_drop_id) where split_drop_id is not null;

create table app.split_drop_handoffs (
 id uuid primary key,
 split_drop_id uuid not null references app.consignment_split_drops(id),
 trip_id uuid not null references app.trips(id),
 consignment_id uuid not null references app.consignments(id),
 issued_by text not null references better_auth."user"(id),
 code_hash text not null,
 expires_at timestamptz not null,
 attempts integer not null default 0 check(attempts between 0 and 5),
 created_at timestamptz not null default now(),
 revoked_at timestamptz,
 consumed_at timestamptz,
 verified_by_driver_id uuid references app.drivers(id),
 evidence_id uuid references app.evidence_records(id),
 check((consumed_at is null)=(verified_by_driver_id is null)),
 foreign key(trip_id,consignment_id) references app.trip_consignments(trip_id,consignment_id)
);
create unique index one_open_split_handoff on app.split_drop_handoffs(split_drop_id) where consumed_at is null and revoked_at is null;
create unique index one_consumed_split_handoff on app.split_drop_handoffs(split_drop_id) where consumed_at is not null;

alter table app.consignment_split_plans enable row level security;
alter table app.consignment_split_drops enable row level security;
alter table app.split_drop_handoffs enable row level security;
grant select,insert,update on app.consignment_split_plans to prayaan_api;
grant select,insert on app.consignment_split_drops to prayaan_api;
grant select,insert,update on app.split_drop_handoffs to prayaan_api;
create policy split_plans_read on app.consignment_split_plans for select to prayaan_api using(app.actor_consignment_ok(consignment_id));
create policy split_plans_create on app.consignment_split_plans for insert to prayaan_api with check(app.actor_consignment_buyer(consignment_id) and approved_by=app.actor_id());
create policy split_plans_supersede on app.consignment_split_plans for update to prayaan_api using(app.actor_consignment_buyer(consignment_id)) with check(app.actor_consignment_buyer(consignment_id));
create policy split_drops_read on app.consignment_split_drops for select to prayaan_api using(exists(select 1 from app.consignment_split_plans p where p.id=plan_id));
create policy split_drops_create on app.consignment_split_drops for insert to prayaan_api with check(exists(select 1 from app.consignment_split_plans p where p.id=plan_id and app.actor_consignment_buyer(p.consignment_id)));
create policy split_handoffs_read on app.split_drop_handoffs for select to prayaan_api using(app.actor_consignment_buyer(consignment_id) or app.actor_trip_driver(trip_id));
create policy split_handoffs_create on app.split_drop_handoffs for insert to prayaan_api with check(app.actor_consignment_buyer(consignment_id) and issued_by=app.actor_id() and consumed_at is null);
create policy split_handoffs_write on app.split_drop_handoffs for update to prayaan_api using(app.actor_consignment_buyer(consignment_id) or app.actor_trip_driver(trip_id)) with check(app.actor_consignment_buyer(consignment_id) or app.actor_trip_driver(trip_id));

create function app.guard_split_plan() returns trigger language plpgsql set search_path=pg_catalog,pg_temp as $$
declare c app.consignments; o app.orders; original_destination jsonb; latest_version integer;
begin
 select * into c from app.consignments where id=new.consignment_id;
 select * into o from app.orders where id=c.order_id for update;
 select * into c from app.consignments where id=new.consignment_id for update;
 if new.order_id<>c.order_id or new.buyer_business_id<>o.buyer_business_id or not app.actor_consignment_buyer(c.id) then
   raise exception 'Split plan must belong to its actual Buyer and consignment' using errcode='42501';
 end if;
 if o.status<>'PLACED' or c.status not in('PENDING','READY') or c.packing_version is null or exists(select 1 from app.order_payment_records x where x.order_id=o.id and x.purpose='ADVANCE' and x.status='SUCCEEDED_DEMO')
   or exists(select 1 from app.trip_consignments x where x.consignment_id=c.id)
   or exists(select 1 from app.load_events x where x.consignment_id=c.id)
   or exists(select 1 from app.direct_bank_instructions x join app.consignments booked on booked.id=x.consignment_id where booked.order_id=c.order_id and x.status not in('VOIDED','REVERSED')) then
   raise exception 'Split plans are fixed before payment, trip booking and physical handover' using errcode='23514';
 end if;
 if tg_op='INSERT' then
  select p.version,p.source_snapshot->'originalDestination' into latest_version,original_destination
   from app.consignment_split_plans p where p.consignment_id=c.id order by p.version desc limit 1;
  if new.version<>coalesce(latest_version,0)+1 or new.source_snapshot->'originalDestination' is distinct from coalesce(original_destination,c.destination) then
   raise exception 'Approval history must retain the original booking gate and the next plan version' using errcode='23514';
  end if;
 end if;
 if tg_op='INSERT' and (new.approved_at<>transaction_timestamp() or new.approved_by<>app.actor_id() or new.source_consignment_version<>c.version) then
   raise exception 'Plan approval must bind the current cargo and actor' using errcode='23514';
 end if;
 if tg_op='UPDATE' and (old.status<>'ACTIVE' or new.status<>'SUPERSEDED' or
    (new.id,new.consignment_id,new.order_id,new.buyer_business_id,new.version,new.approved_by,new.approved_at,new.source_consignment_version,new.source_snapshot)
    is distinct from (old.id,old.consignment_id,old.order_id,old.buyer_business_id,old.version,old.approved_by,old.approved_at,old.source_consignment_version,old.source_snapshot)) then
   raise exception 'Approved split plan history is immutable' using errcode='23514';
 end if;
 return new;
end $$;
create trigger split_plan_guard before insert or update on app.consignment_split_plans for each row execute function app.guard_split_plan();

create function app.guard_split_measurement() returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare p app.consignment_split_plans;
begin
 if tg_op='UPDATE' and (new.split_drop_id,new.consignment_id,new.trip_id,new.kind) is distinct from (old.split_drop_id,old.consignment_id,old.trip_id,old.kind) then
  raise exception 'Measurement allocation identity is immutable' using errcode='23514';
 end if;
 if new.split_drop_id is null then
  if new.kind='UNLOAD' and exists(select 1 from app.consignment_split_plans where consignment_id=new.consignment_id and status='ACTIVE') then
   raise exception 'Split deliveries require allocation-scoped unloading' using errcode='23514';
  end if;
  return new;
 end if;
 select plan.* into p from app.consignment_split_drops d join app.consignment_split_plans plan on plan.id=d.plan_id where d.id=new.split_drop_id;
 if p.consignment_id is distinct from new.consignment_id or p.status<>'ACTIVE' or new.kind<>'UNLOAD'
   or not exists(select 1 from app.route_stops s where s.trip_id=new.trip_id and s.split_drop_id=new.split_drop_id) then
   raise exception 'Split measurement must match its current allocated route stop' using errcode='23514';
 end if;
 if tg_op='UPDATE' and exists(select 1 from app.split_drop_handoffs h where h.split_drop_id=old.split_drop_id and h.consumed_at is not null) then
   raise exception 'Confirmed drop measurements are immutable' using errcode='23514';
 end if;
 return new;
end $$;
create trigger split_measurement_guard before insert or update on app.load_events for each row execute function app.guard_split_measurement();


create function app.guard_split_drop_insert() returns trigger language plpgsql set search_path=pg_catalog,pg_temp as $$
declare p app.consignment_split_plans;
begin
 select * into p from app.consignment_split_plans where id=new.plan_id;
 if p.id is null or p.status<>'ACTIVE' or p.approved_at<>transaction_timestamp() or p.approved_by<>app.actor_id() then
  raise exception 'Approved allocation rows can only be appended in the approving transaction' using errcode='23514';
 end if;
 return new;
end $$;
create trigger split_drop_insert_guard before insert on app.consignment_split_drops for each row execute function app.guard_split_drop_insert();


create function app.consignment_split_plan_view(p_consignment uuid) returns jsonb
language sql stable set search_path=pg_catalog,pg_temp as $$
 select jsonb_build_object('id',p.id,'consignmentId',p.consignment_id,'version',p.version,'approvedAt',p.approved_at,
   'drops',(select jsonb_agg(jsonb_build_object('id',d.id,'sequence',d.sequence,'address',d.address,
     'plannedWeightKg',d.planned_weight_kg::text,'plannedVolumeM3',d.planned_volume_m3::text,
     'plannedPackageCount',d.planned_package_count,'items',d.items) order by d.sequence)
     from app.consignment_split_drops d where d.plan_id=p.id))
 from app.consignment_split_plans p where p.consignment_id=p_consignment and p.status='ACTIVE';
$$;
revoke all on function app.consignment_split_plan_view(uuid) from public;
grant execute on function app.consignment_split_plan_view(uuid) to prayaan_api;


-- Explicit operator accounting is separate from physically unloaded goods.
create table app.split_delivery_reconciliations (
 id uuid primary key default gen_random_uuid(),
 plan_id uuid not null references app.consignment_split_plans(id),
 trip_id uuid not null references app.trips(id),
 consignment_id uuid not null references app.consignments(id),
 measurement_fingerprint text not null,
 loss_weight_kg numeric(17,3) not null check(loss_weight_kg>=0),
 loss_package_count integer not null check(loss_package_count>=0),
 loss_items jsonb not null check(jsonb_typeof(loss_items)='object'),
 reason text not null check(length(btrim(reason)) between 5 and 1000),
 accounted_by text not null references better_auth."user"(id),
 accounted_at timestamptz not null default now(),
 unique(plan_id,trip_id,measurement_fingerprint),
 foreign key(trip_id,consignment_id) references app.trip_consignments(trip_id,consignment_id)
);
alter table app.split_delivery_reconciliations enable row level security;
grant select,insert on app.split_delivery_reconciliations to prayaan_api;
create policy split_reconciliation_read on app.split_delivery_reconciliations for select to prayaan_api using(app.actor_consignment_ok(consignment_id));
create policy split_reconciliation_create on app.split_delivery_reconciliations for insert to prayaan_api with check(app.actor_trip_owner(trip_id) and accounted_by=app.actor_id());

create function app.split_measurement_fingerprint(p_trip uuid,p_consignment uuid) returns text
language sql stable set search_path=pg_catalog,pg_temp as $$
 select md5(coalesce(jsonb_agg(jsonb_build_object('id',e.id,'revision',e.correction_revision,'status',e.status,
   'kind',e.kind,'drop',e.split_drop_id,'weight',e.actual_weight_kg,'packages',e.actual_package_count,
   'items',(select jsonb_agg(jsonb_build_object('id',i.order_item_id,'actual',i.actual_quantity) order by i.order_item_id)
     from app.load_event_items i where i.load_event_id=e.id)) order by e.id)::text,''))
 from app.load_events e where e.trip_id=p_trip and e.consignment_id=p_consignment;
$$;
revoke all on function app.split_measurement_fingerprint(uuid,uuid) from public;
grant execute on function app.split_measurement_fingerprint(uuid,uuid) to prayaan_api;

create function app.split_delivery_balanced(p_trip uuid,p_consignment uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select exists(select 1 from app.consignment_split_plans p
  join app.load_events loaded on loaded.consignment_id=p.consignment_id and loaded.trip_id=p_trip and loaded.kind='LOAD'
  left join app.split_delivery_reconciliations r on r.plan_id=p.id and r.trip_id=p_trip
    and r.measurement_fingerprint=app.split_measurement_fingerprint(p_trip,p_consignment)
  where p.consignment_id=p_consignment and p.status='ACTIVE'
    and (app.actor_consignment_buyer(p_consignment) or app.actor_trip_driver(p_trip) or app.actor_trip_owner(p_trip))
    and exists(select 1 from app.load_event_items li where li.load_event_id=loaded.id)
    and not exists(select 1 from app.order_items oi join app.consignments c on c.order_id=oi.order_id and c.seller_business_id=oi.seller_business_id
      where c.id=p_consignment and not exists(select 1 from app.load_event_items li where li.load_event_id=loaded.id and li.order_item_id=oi.id))
    and not exists(select 1 from app.consignment_split_drops d where d.plan_id=p.id and not exists(
      select 1 from app.load_events e where e.trip_id=p_trip and e.split_drop_id=d.id and e.status in('RECORDED','RESOLVED')))
    and (select coalesce(sum(e.actual_weight_kg),0) from app.load_events e where e.trip_id=p_trip
      and e.consignment_id=p_consignment and e.split_drop_id is not null)+coalesce(r.loss_weight_kg,0)=loaded.actual_weight_kg
    and (select coalesce(sum(e.actual_package_count),0) from app.load_events e where e.trip_id=p_trip
      and e.consignment_id=p_consignment and e.split_drop_id is not null)+coalesce(r.loss_package_count,0)=loaded.actual_package_count
    and not exists(select 1 from app.load_event_items li where li.load_event_id=loaded.id and
      (select coalesce(sum(ui.actual_quantity),0) from app.load_event_items ui join app.load_events u on u.id=ui.load_event_id
       where u.trip_id=p_trip and u.consignment_id=p_consignment and u.split_drop_id is not null and ui.order_item_id=li.order_item_id)
       +coalesce((r.loss_items->>li.order_item_id::text)::numeric,0)<>li.actual_quantity)
 );
$$;
revoke all on function app.split_delivery_balanced(uuid,uuid) from public;
grant execute on function app.split_delivery_balanced(uuid,uuid) to prayaan_api;

create function app.whole_consignment_delivery_receipt_ready(p_trip uuid,p_consignment uuid)
returns boolean language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select exists (
  select 1 from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id
  join app.load_events l on l.trip_id=tc.trip_id and l.consignment_id=c.id and l.kind='LOAD'
  join app.load_events u on u.trip_id=tc.trip_id and u.consignment_id=c.id and u.kind='UNLOAD'
  join app.evidence_records cargo on cargo.id=u.evidence_id and cargo.trip_id=tc.trip_id
    and cargo.driver_id=u.driver_id and cargo.kind='UNLOADING'
  join app.media_assets cargo_media on cargo_media.id=cargo.media_asset_id and cargo_media.status='READY'
  where tc.trip_id=p_trip and c.id=p_consignment
   and (app.actor_consignment_buyer(c.id) or app.actor_trip_driver(tc.trip_id))
   and l.status in('RECORDED','RESOLVED','REVIEW_REQUIRED') and u.status in('RECORDED','RESOLVED')
   and exists(select 1 from app.order_items oi where oi.order_id=c.order_id and oi.seller_business_id=c.seller_business_id)
   and not exists(select 1 from app.order_items oi
     left join app.load_event_items li on li.order_item_id=oi.id and li.load_event_id=l.id
     left join app.load_event_items ui on ui.order_item_id=oi.id and ui.load_event_id=u.id
     where oi.order_id=c.order_id and oi.seller_business_id=c.seller_business_id and (li.id is null or ui.id is null))
   and exists(select 1 from app.trip_events prepared
     join app.evidence_records proof on proof.id::text=prepared.details->>'evidenceId'
       and proof.trip_id=tc.trip_id and proof.driver_id=u.driver_id and proof.kind='DELIVERY'
     join app.media_assets proof_media on proof_media.id=proof.media_asset_id and proof_media.status='READY'
     where prepared.trip_id=tc.trip_id and (
       (prepared.kind in('POOL_STOP_PREPARED','POOL_STOP_COMPLETED')
        and prepared.details->>'consignmentId'=c.id::text and prepared.details->>'kind'='DROP')
       or (prepared.kind='DELIVERY_SUBMITTED'
        and not exists(select 1 from app.pool_route_revisions r where r.trip_id=tc.trip_id))
     ))
 );
$$;
revoke all on function app.whole_consignment_delivery_receipt_ready(uuid,uuid) from public;
grant execute on function app.whole_consignment_delivery_receipt_ready(uuid,uuid) to prayaan_api;

create or replace function app.consignment_delivery_receipt_ready(p_trip uuid,p_consignment uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select case when exists(select 1 from app.consignment_split_plans p where p.consignment_id=p_consignment and p.status='ACTIVE')
 then (app.actor_consignment_buyer(p_consignment) or app.actor_trip_driver(p_trip))
   and app.split_delivery_balanced(p_trip,p_consignment)
   and not exists(select 1 from app.consignment_split_drops d join app.consignment_split_plans p on p.id=d.plan_id
     where p.consignment_id=p_consignment and p.status='ACTIVE' and not exists(
       select 1 from app.load_events u join app.evidence_records cargo on cargo.id=u.evidence_id
       join app.media_assets cm on cm.id=cargo.media_asset_id and cm.status='READY'
       join app.route_stops s on s.split_drop_id=d.id and s.trip_id=p_trip
       join app.trip_events prepared on prepared.trip_id=p_trip and prepared.kind in('POOL_STOP_PREPARED','POOL_STOP_COMPLETED')
         and prepared.details->>'stopId'=s.id::text
       join app.evidence_records proof on proof.id::text=prepared.details->>'evidenceId' and proof.trip_id=p_trip
         and proof.driver_id=u.driver_id and proof.kind='DELIVERY'
       join app.media_assets pm on pm.id=proof.media_asset_id and pm.status='READY'
       where u.split_drop_id=d.id and u.trip_id=p_trip and u.status in('RECORDED','RESOLVED')
         and cargo.trip_id=p_trip and cargo.driver_id=u.driver_id and cargo.kind='UNLOADING'
     ))
 else app.whole_consignment_delivery_receipt_ready(p_trip,p_consignment) end;
$$;
revoke all on function app.consignment_delivery_receipt_ready(uuid,uuid) from public;
grant execute on function app.consignment_delivery_receipt_ready(uuid,uuid) to prayaan_api;


-- Each receipt binds reviewed cargo plus a separate ready delivery proof.
create function app.split_drop_receipt_ready(p_trip uuid,p_drop uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select exists(select 1 from app.consignment_split_drops d join app.consignment_split_plans p on p.id=d.plan_id and p.status='ACTIVE'
   join app.route_stops s on s.split_drop_id=d.id and s.trip_id=p_trip
   join app.load_events u on u.split_drop_id=d.id and u.trip_id=p_trip and u.consignment_id=p.consignment_id and u.status in('RECORDED','RESOLVED')
   join app.evidence_records cargo on cargo.id=u.evidence_id and cargo.trip_id=p_trip and cargo.driver_id=u.driver_id and cargo.kind='UNLOADING'
   join app.media_assets cm on cm.id=cargo.media_asset_id and cm.status='READY'
   join app.trip_events e on e.trip_id=p_trip and e.kind='POOL_STOP_PREPARED' and e.details->>'stopId'=s.id::text
     and e.details->>'consignmentId'=p.consignment_id::text and e.details->>'splitDropId'=d.id::text
   join app.evidence_records proof on proof.id::text=e.details->>'evidenceId' and proof.trip_id=p_trip and proof.driver_id=u.driver_id and proof.kind='DELIVERY'
   join app.media_assets pm on pm.id=proof.media_asset_id and pm.status='READY'
   where d.id=p_drop and exists(select 1 from app.trips t join app.consignments c on c.id=p.consignment_id
     join app.driver_assignments a on a.trip_id=t.id and a.driver_id=u.driver_id and a.status='ACKNOWLEDGED'
     where t.id=p_trip and t.status='IN_PROGRESS' and c.status in('IN_TRANSIT','DELIVERY_PENDING_CONFIRMATION'))
     and not exists(select 1 from app.trip_exceptions where trip_id=p_trip and status='OPEN')
     and not exists(select 1 from app.trip_change_approvals a join app.driver_assignments da on da.id=a.assignment_id
       where a.trip_id=p_trip and a.status in('PENDING','REJECTED') and da.status='ACKNOWLEDGED')
     and (app.actor_consignment_buyer(p.consignment_id) or app.actor_trip_driver(p_trip) or app.actor_trip_owner(p_trip))
     and not exists(select 1 from app.route_stops earlier where earlier.trip_id=p_trip and earlier.sequence<s.sequence
       and not exists(select 1 from app.trip_events done where done.trip_id=p_trip and done.kind='POOL_STOP_COMPLETED' and done.details->>'stopId'=earlier.id::text)));
$$;
revoke all on function app.split_drop_receipt_ready(uuid,uuid) from public;
grant execute on function app.split_drop_receipt_ready(uuid,uuid) to prayaan_api;

create function app.guard_split_handoff() returns trigger language plpgsql set search_path=pg_catalog,pg_temp as $$
declare p app.consignment_split_plans;
begin
 select plan.* into p from app.consignment_split_drops d join app.consignment_split_plans plan on plan.id=d.plan_id where d.id=new.split_drop_id;
 if p.consignment_id is distinct from new.consignment_id or p.status<>'ACTIVE'
   or not app.split_drop_receipt_ready(new.trip_id,new.split_drop_id) then
  raise exception 'A receipt requires the current approved, prepared and reviewed drop' using errcode='23514';
 end if;
 if tg_op='INSERT' then
  if not app.actor_consignment_buyer(new.consignment_id) or new.issued_by<>app.actor_id() or new.consumed_at is not null
    or new.revoked_at is not null or new.attempts<>0 or new.evidence_id is not null
    or new.created_at<>transaction_timestamp() or new.expires_at>now()+interval '5 minutes' or new.expires_at<=now() then
    raise exception 'Only the actual Buyer can issue a fresh receipt' using errcode='42501';
  end if;
 else
  if old.consumed_at is not null or old.revoked_at is not null or
    (to_jsonb(new)-array['attempts','revoked_at','consumed_at','verified_by_driver_id','evidence_id']) is distinct from
    (to_jsonb(old)-array['attempts','revoked_at','consumed_at','verified_by_driver_id','evidence_id']) then
   raise exception 'Receipt history is immutable' using errcode='23514';
  end if;
  if app.actor_consignment_buyer(old.consignment_id) and new.revoked_at=transaction_timestamp()
    and (new.attempts,new.consumed_at,new.verified_by_driver_id,new.evidence_id) is not distinct from
      (old.attempts,old.consumed_at,old.verified_by_driver_id,old.evidence_id) then return new; end if;
  if not app.actor_trip_driver(old.trip_id) or old.attempts>=5 or old.expires_at<=now() or new.revoked_at is not null then
   raise exception 'Only the current Driver can verify an unexpired receipt' using errcode='42501';
  end if;
  if new.consumed_at is null then
   if new.attempts<>old.attempts+1 or new.verified_by_driver_id is not null or new.evidence_id is not null then
    raise exception 'Invalid receipt attempt' using errcode='23514';
   end if;
  elsif new.consumed_at<>transaction_timestamp() or new.attempts<>old.attempts or not app.actor_driver(new.verified_by_driver_id)
    or not exists(select 1 from app.driver_assignments a where a.trip_id=new.trip_id and a.driver_id=new.verified_by_driver_id and a.status='ACKNOWLEDGED')
    or not exists(select 1 from app.route_stops s join app.trip_events e on e.trip_id=s.trip_id and e.kind='POOL_STOP_PREPARED'
       and e.details->>'stopId'=s.id::text and e.details->>'evidenceId'=new.evidence_id::text
       where s.trip_id=new.trip_id and s.split_drop_id=new.split_drop_id) then
    raise exception 'Receipt must bind this Driver and prepared proof' using errcode='23514';
  end if;
 end if;
 return new;
end $$;
create trigger split_handoff_guard before insert or update on app.split_drop_handoffs for each row execute function app.guard_split_handoff();

-- The bridge only projects the already signed final allocation into the existing
-- Buyer email-confirmation workflow. It does not approve delivery itself.
create function app.bridge_final_split_receipt(p_handoff uuid) returns uuid
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare h app.split_drop_handoffs; p app.consignment_split_plans; d app.consignment_split_drops;
begin
 select * into h from app.split_drop_handoffs where id=p_handoff;
 select * into d from app.consignment_split_drops where id=h.split_drop_id;
 select * into p from app.consignment_split_plans where id=d.plan_id;
 if h.id is null or not app.actor_driver(h.verified_by_driver_id) or not app.actor_trip_driver(h.trip_id)
   or h.consumed_at is null or h.revoked_at is not null or p.status<>'ACTIVE' or p.consignment_id<>h.consignment_id
   or d.sequence<>(select max(x.sequence) from app.consignment_split_drops x where x.plan_id=p.id)
   or not app.consignment_delivery_receipt_ready(h.trip_id,h.consignment_id)
   or exists(select 1 from app.consignment_split_drops x where x.plan_id=p.id and not exists(
    select 1 from app.split_drop_handoffs signed where signed.split_drop_id=x.id and signed.trip_id=h.trip_id and signed.consumed_at is not null and signed.revoked_at is null)) then
   raise exception 'Final split receipt is incomplete or outside the current Driver scope' using errcode='42501';
 end if;
 insert into app.delivery_handoff_codes(id,trip_id,consignment_id,issued_by_auth_user_id,code_hash,expires_at,consumed_at,
   verified_by_driver_id,verified_evidence_id)
 values(h.id,h.trip_id,h.consignment_id,h.issued_by,h.code_hash,h.expires_at,h.consumed_at,h.verified_by_driver_id,h.evidence_id)
 on conflict(id) do nothing;
 return h.id;
end $$;
revoke all on function app.bridge_final_split_receipt(uuid) from public;
grant execute on function app.bridge_final_split_receipt(uuid) to prayaan_api;

create function app.guard_split_stop_identity() returns trigger language plpgsql set search_path=pg_catalog,pg_temp as $$
begin
 if new.split_drop_id is distinct from old.split_drop_id and exists(select 1 from app.trip_events e where e.trip_id=old.trip_id
   and e.kind in('POOL_STOP_PREPARED','POOL_STOP_COMPLETED') and e.details->>'stopId'=old.id::text) then
  raise exception 'Prepared split allocation identity is immutable' using errcode='23514';
 end if;
 return new;
end $$;
create trigger split_stop_identity_guard before update on app.route_stops for each row execute function app.guard_split_stop_identity();


create function app.guard_split_reconciliation() returns trigger language plpgsql set search_path=pg_catalog,pg_temp as $$
declare p app.consignment_split_plans; loaded app.load_events; expected_items jsonb;
begin
 perform 1 from app.trips where id=new.trip_id for update;
 select * into p from app.consignment_split_plans where id=new.plan_id;
 select * into loaded from app.load_events where trip_id=new.trip_id and consignment_id=new.consignment_id and kind='LOAD';
 if p.id is null or loaded.id is null or p.consignment_id<>new.consignment_id or p.status<>'ACTIVE'
   or not app.actor_trip_owner(new.trip_id) or new.accounted_by<>app.actor_id() or new.accounted_at<>transaction_timestamp()
   or new.measurement_fingerprint<>app.split_measurement_fingerprint(new.trip_id,new.consignment_id)
   or exists(select 1 from app.consignment_split_drops d where d.plan_id=p.id and not exists(select 1 from app.load_events e
     where e.trip_id=new.trip_id and e.split_drop_id=d.id and e.status in('RECORDED','RESOLVED')))
   or exists(select 1 from app.split_drop_handoffs h where h.trip_id=new.trip_id and h.consignment_id=new.consignment_id
     and h.consumed_at is not null and h.split_drop_id=(select d.id from app.consignment_split_drops d where d.plan_id=p.id order by d.sequence desc limit 1)) then
   raise exception 'Shortage accounting must bind the current complete reviewed measurements and Fleet actor' using errcode='23514';
 end if;
 select jsonb_object_agg(li.order_item_id::text,(li.actual_quantity-coalesce((select sum(ui.actual_quantity)
  from app.load_event_items ui join app.load_events u on u.id=ui.load_event_id where u.trip_id=new.trip_id
   and u.consignment_id=new.consignment_id and u.split_drop_id is not null and ui.order_item_id=li.order_item_id),0))::text)
  into expected_items from app.load_event_items li where li.load_event_id=loaded.id;
 if new.loss_items is distinct from expected_items or
    new.loss_weight_kg<>loaded.actual_weight_kg-coalesce((select sum(e.actual_weight_kg) from app.load_events e
      where e.trip_id=new.trip_id and e.consignment_id=new.consignment_id and e.split_drop_id is not null),0)
    or new.loss_package_count<>loaded.actual_package_count-coalesce((select sum(e.actual_package_count) from app.load_events e
      where e.trip_id=new.trip_id and e.consignment_id=new.consignment_id and e.split_drop_id is not null),0)
    or exists(select 1 from jsonb_each_text(new.loss_items) i where i.value::numeric<0) then
   raise exception 'Accounted shortage must exactly equal measured loading minus all physical unloads' using errcode='23514';
 end if;
 return new;
end $$;
create trigger split_reconciliation_guard before insert on app.split_delivery_reconciliations for each row execute function app.guard_split_reconciliation();

-- Validate the final state of the approving transaction, including callers that
-- bypass HTTP. A plan cannot commit empty, incomplete, with foreign items/gates,
-- or with fabricated allocation totals.
create function app.check_split_plan_totals() returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare pid uuid; p app.consignment_split_plans; c app.consignments; n integer;
begin
 if tg_table_name='consignment_split_plans' then pid:=new.id; else pid:=new.plan_id; end if;
 select * into p from app.consignment_split_plans where id=pid;
 if p.status<>'ACTIVE' then return null; end if;
 select * into c from app.consignments where id=p.consignment_id;
 select count(*) into n from app.consignment_split_drops where plan_id=p.id;
 if n<2 or n>4 or (select max(sequence) from app.consignment_split_drops where plan_id=p.id)<>n-1
  or (select sum(planned_weight_kg) from app.consignment_split_drops where plan_id=p.id)<>c.weight_kg
  or (select sum(planned_volume_m3) from app.consignment_split_drops where plan_id=p.id)<>c.volume_m3
  or (select sum(planned_package_count) from app.consignment_split_drops where plan_id=p.id)<>c.package_count
  or exists(select 1 from app.consignment_split_drops d where d.plan_id=p.id and (
    jsonb_typeof(d.address)<>'object' or d.address->>'confirmationStatus' is distinct from 'USER_CONFIRMED'
    or not exists(select 1 from app.business_locations loc where loc.id::text=d.address->>'sourceLocationId'
      and loc.business_id=p.buyer_business_id and loc.current_version::text=d.address->>'sourceLocationVersion'
      and loc.archived_at is null and loc.kind='DELIVERY_GATE' and exists(select 1 from app.business_location_versions v
       where v.location_id=loc.id and v.version=loc.current_version and v.confirmation_status='USER_CONFIRMED'
         and v.latitude=(d.address->>'latitude')::numeric and v.longitude=(d.address->>'longitude')::numeric and v.city=d.address->>'city'))
    or (select count(*) from jsonb_array_elements(d.items))<>(select count(distinct i->>'orderItemId') from jsonb_array_elements(d.items) i)
    or exists(select 1 from jsonb_array_elements(d.items) i where jsonb_typeof(i->'quantity') is distinct from 'string' or (i->>'quantity') !~ '^\d{1,14}(\.\d{1,4})?$' or (i->>'quantity')::numeric<0 or not exists(
      select 1 from app.order_items oi where oi.id::text=i->>'orderItemId' and oi.order_id=c.order_id and oi.seller_business_id=c.seller_business_id))
    or not exists(select 1 from jsonb_array_elements(d.items) i where (i->>'quantity')::numeric>0)))
  or (select count(distinct address->>'sourceLocationId') from app.consignment_split_drops where plan_id=p.id)<>n
  or exists(select 1 from app.order_items oi where oi.order_id=c.order_id and oi.seller_business_id=c.seller_business_id
    and oi.quantity<>coalesce((select sum((i->>'quantity')::numeric) from app.consignment_split_drops d,
      lateral jsonb_array_elements(d.items) i where d.plan_id=p.id and i->>'orderItemId'=oi.id::text),0)) then
  raise exception 'Approved split plan is incomplete or does not conserve its actual parent allocation' using errcode='23514';
 end if;
 return null;
end $$;
revoke all on function app.check_split_plan_totals() from public;
create constraint trigger split_plan_totals after insert on app.consignment_split_plans deferrable initially deferred for each row execute function app.check_split_plan_totals();
create constraint trigger split_drop_totals after insert on app.consignment_split_drops deferrable initially deferred for each row execute function app.check_split_plan_totals();

create function app.guard_split_parent_completion() returns trigger language plpgsql set search_path=pg_catalog,pg_temp as $$
declare p app.consignment_split_plans; tid uuid; last_drop uuid;
begin
 select * into p from app.consignment_split_plans where consignment_id=new.id and status='ACTIVE';
 if p.id is null then return new; end if;
 if old.status='DELIVERED' and new.status is distinct from old.status then
  raise exception 'Confirmed split delivery history is immutable' using errcode='23514';
 end if;
 if new.status='DELIVERED' and old.status is distinct from new.status and (
   not app.actor_consignment_buyer(new.id) or not exists(select 1 from app.action_confirmations a
    where a.actor_user_id=app.actor_id() and a.action='CONFIRM_DELIVERY' and a.resource_id=new.id and a.resource_version=old.version
      and a.verified_at is not null and a.consumed_at=transaction_timestamp() and a.expires_at>now())) then
  raise exception 'Final split completion requires this Buyer’s consumed current-version email confirmation' using errcode='42501';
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
create trigger split_parent_completion_guard before update on app.consignments for each row execute function app.guard_split_parent_completion();


create function app.check_split_measured_totals() returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare eid uuid; e app.load_events; loaded app.load_events;
begin
 if tg_table_name='load_events' then eid:=new.id; else eid:=new.load_event_id; end if;
 select * into e from app.load_events where id=eid;
 if not exists(select 1 from app.consignment_split_plans where consignment_id=e.consignment_id and status='ACTIVE') then return null; end if;
 select * into loaded from app.load_events where trip_id=e.trip_id and consignment_id=e.consignment_id and kind='LOAD';
 if loaded.id is null then raise exception 'Actual loading required before split unloading' using errcode='23514'; end if;
 if e.kind='UNLOAD' and (e.split_drop_id is null or
    (select count(*) from app.load_event_items where load_event_id=e.id)<>(select count(*) from app.load_event_items where load_event_id=loaded.id)
    or exists(select 1 from app.load_event_items ui where ui.load_event_id=e.id and (
      not exists(select 1 from app.load_event_items li where li.load_event_id=loaded.id and li.order_item_id=ui.order_item_id)
      or ui.actual_quantity>coalesce((select (i->>'quantity')::numeric from app.consignment_split_drops d,
        lateral jsonb_array_elements(d.items) i where d.id=e.split_drop_id and i->>'orderItemId'=ui.order_item_id::text),0))))
   or (select coalesce(sum(u.actual_weight_kg),0) from app.load_events u where u.trip_id=e.trip_id and u.consignment_id=e.consignment_id and u.kind='UNLOAD')>loaded.actual_weight_kg
   or (select coalesce(sum(u.actual_package_count),0) from app.load_events u where u.trip_id=e.trip_id and u.consignment_id=e.consignment_id and u.kind='UNLOAD')>loaded.actual_package_count
   or exists(select 1 from app.load_event_items li where li.load_event_id=loaded.id and li.actual_quantity<
    (select coalesce(sum(ui.actual_quantity),0) from app.load_event_items ui join app.load_events u on u.id=ui.load_event_id
      where u.trip_id=e.trip_id and u.consignment_id=e.consignment_id and u.kind='UNLOAD' and ui.order_item_id=li.order_item_id)) then
   raise exception 'Split unload exceeds approved allocation or actual onboard cargo, or omits loaded items' using errcode='23514';
 end if;
 return null;
end $$;
revoke all on function app.check_split_measured_totals() from public;
create constraint trigger split_measured_totals after insert or update on app.load_events deferrable initially deferred for each row execute function app.check_split_measured_totals();
create constraint trigger split_measured_items after insert or update on app.load_event_items deferrable initially deferred for each row execute function app.check_split_measured_totals();


create function app.guard_split_legacy_receipt() returns trigger language plpgsql set search_path=pg_catalog,pg_temp as $$
begin
 if new.consignment_id is null and exists(select 1 from app.trip_consignments tc join app.consignment_split_plans p on p.consignment_id=tc.consignment_id and p.status='ACTIVE' where tc.trip_id=new.trip_id) then
  raise exception 'Whole-trip receipts cannot replace individual split receipts' using errcode='23514';
 end if;
 if new.consignment_id is not null and exists(select 1 from app.consignment_split_plans p where p.consignment_id=new.consignment_id and p.status='ACTIVE')
   and not exists(select 1 from app.split_drop_handoffs h join app.consignment_split_drops d on d.id=h.split_drop_id
     join app.consignment_split_plans p on p.id=d.plan_id and p.status='ACTIVE'
     where h.id=new.id and h.trip_id=new.trip_id and h.consignment_id=new.consignment_id
       and h.issued_by=new.issued_by_auth_user_id and h.code_hash=new.code_hash and h.expires_at=new.expires_at
       and h.consumed_at=new.consumed_at and h.verified_by_driver_id=new.verified_by_driver_id and h.evidence_id=new.verified_evidence_id
       and h.consumed_at is not null and h.revoked_at is null and new.revoked_at is null and new.attempts=0
       and d.sequence=(select max(last.sequence) from app.consignment_split_drops last where last.plan_id=p.id)
       and not exists(select 1 from app.consignment_split_drops needed where needed.plan_id=p.id and not exists(
         select 1 from app.split_drop_handoffs signed where signed.split_drop_id=needed.id and signed.trip_id=h.trip_id and signed.consumed_at is not null and signed.revoked_at is null))) then
   raise exception 'Split receipts can only reach legacy confirmation through the signed final allocation bridge' using errcode='23514';
 end if;
 return new;
end $$;
create trigger split_legacy_receipt_guard before insert or update on app.delivery_handoff_codes for each row execute function app.guard_split_legacy_receipt();


-- Fleet sees signed receipt state without gaining access to private OTP hashes.
create function app.split_drop_receipts_view(p_trip uuid,p_consignment uuid)
returns table(split_drop_id uuid,consumed_at timestamptz,evidence_id uuid)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select h.split_drop_id,h.consumed_at,h.evidence_id from app.split_drop_handoffs h
 where h.trip_id=p_trip and h.consignment_id=p_consignment and h.consumed_at is not null and h.revoked_at is null
   and (app.actor_consignment_buyer(p_consignment) or app.actor_trip_driver(p_trip) or app.actor_trip_owner(p_trip));
$$;
revoke all on function app.split_drop_receipts_view(uuid,uuid) from public;
grant execute on function app.split_drop_receipts_view(uuid,uuid) to prayaan_api;
revoke all on function app.guard_split_measurement() from public;

create index split_handoff_trip_cargo on app.split_drop_handoffs(trip_id,consignment_id,created_at desc);
create index split_reconciliation_trip_cargo on app.split_delivery_reconciliations(trip_id,consignment_id);
