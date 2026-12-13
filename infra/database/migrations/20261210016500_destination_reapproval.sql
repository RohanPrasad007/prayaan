-- Explicit pre-handover corrections only. No historical or live rerouting.
alter table app.consignments add column routing_revision integer not null default 0 check (routing_revision>=0);

create table app.destination_change_requests (
  id uuid primary key default gen_random_uuid(),
  consignment_id uuid not null references app.consignments(id),
  expected_consignment_version integer not null,
  trip_id uuid references app.trips(id),
  expected_trip_version integer,
  affected_consignment_ids uuid[] not null,
  participant_business_ids uuid[] not null,
  buyer_business_id uuid not null references app.businesses(id),
  initiator_business_id uuid not null references app.businesses(id),
  location_side text not null default 'DESTINATION' check(location_side in ('ORIGIN','DESTINATION')),
  location_id uuid not null references app.business_locations(id),
  location_version integer not null,
  previous_location jsonb not null,
  proposed_location jsonb not null,
  reason text not null check(length(btrim(reason)) between 20 and 1000),
  status text not null default 'PENDING' check(status in ('PENDING','APPLIED','REJECTED','CANCELLED')),
  version integer not null default 1 check(version>0),
  created_by text not null references better_auth."user"(id),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index destination_change_one_pending on app.destination_change_requests(consignment_id) where status='PENDING';
create index destination_change_history on app.destination_change_requests(consignment_id,created_at desc,id desc);
create index destination_change_participants on app.destination_change_requests using gin(participant_business_ids);
create table app.destination_change_decisions (
  request_id uuid not null references app.destination_change_requests(id),
  business_id uuid not null references app.businesses(id),
  decision text not null check(decision in ('APPROVE','REJECT','CANCEL')),
  note text not null check(length(btrim(note)) between 20 and 1000),
  actor_user_id text not null references better_auth."user"(id),
  created_at timestamptz not null default now(),
  primary key(request_id,business_id)
);
create table app.predeparture_route_revisions (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id),
  previous_trip_version integer not null,
  destination_change_id uuid references app.destination_change_requests(id),
  previous_route jsonb not null,
  reason text not null check(length(btrim(reason)) between 20 and 1000),
  created_by text not null references better_auth."user"(id),
  created_at timestamptz not null default now(),
  unique(trip_id,previous_trip_version)
);
alter table app.destination_change_requests enable row level security;
alter table app.destination_change_decisions enable row level security;
alter table app.predeparture_route_revisions enable row level security;
revoke all on app.destination_change_requests,app.destination_change_decisions,app.predeparture_route_revisions from vt_api;
grant select on app.destination_change_requests,app.destination_change_decisions,app.predeparture_route_revisions to vt_api;
create policy destination_change_read on app.destination_change_requests for select to vt_api
  using(exists(select 1 from unnest(participant_business_ids) b(id) where app.actor_member(b.id)));
create policy destination_decision_read on app.destination_change_decisions for select to vt_api
  using(exists(select 1 from app.destination_change_requests r where r.id=request_id));
create policy predeparture_revision_read on app.predeparture_route_revisions for select to vt_api
  using(app.actor_trip_owner(trip_id));

-- Deliberate bounded SECURITY DEFINER operations: a final seller/buyer approval
-- must invalidate Fleet-owned planning rows without granting cross-tenant UPDATE.
-- All helpers are private; only the three authorized entry points are executable.
create function app.address_owner(p_business uuid) returns boolean language sql stable
security definer set search_path=pg_catalog,pg_temp as $$
  select exists(select 1 from app.business_memberships m join app.businesses b on b.id=m.business_id
    where m.business_id=p_business and m.auth_user_id=app.actor_id() and m.status='ACTIVE'
    and m.role='OWNER' and b.status='ACTIVE')
$$;
revoke all on function app.address_owner(uuid) from public;

create function app.predeparture_route_snapshot(p_trip uuid) returns jsonb language sql stable
security definer set search_path=pg_catalog,pg_temp as $$
  select jsonb_build_object(
    'stops',coalesce((select jsonb_agg(to_jsonb(s) order by s.sequence) from app.route_stops s where s.trip_id=p_trip),'[]'::jsonb),
    'legs',coalesce((select jsonb_agg(to_jsonb(l) order by l.sequence) from app.route_legs l where l.trip_id=p_trip),'[]'::jsonb),
    'memberships',coalesce((select jsonb_agg(to_jsonb(m) order by m.leg_id,m.consignment_id)
      from app.trip_leg_consignments m join app.route_legs l on l.id=m.leg_id where l.trip_id=p_trip),'[]'::jsonb))
$$;
revoke all on function app.predeparture_route_snapshot(uuid) from public;

create function app.predeparture_address_context(p_consignment uuid) returns jsonb language plpgsql
security definer set search_path=pg_catalog,pg_temp as $$
declare c app.consignments; t app.trips; ids uuid[]; parties uuid[]; buyer uuid; n integer;
begin
  -- The shared order lock serializes quote acceptance/code issue/handover.
  -- Lock all affected orders in UUID order before the trip and cargo rows.
  perform o.id from app.orders o where o.id in (
    select x.order_id from app.consignments x where x.id=p_consignment or x.id in (
      select tc.consignment_id from app.trip_consignments tc join app.trips tr on tr.id=tc.trip_id
      where tr.status<>'CANCELLED' and tr.id in(select tc2.trip_id from app.trip_consignments tc2 where tc2.consignment_id=p_consignment)))
    order by o.id for update;
  select count(*) into n from app.trip_consignments tc join app.trips tr on tr.id=tc.trip_id
    where tc.consignment_id=p_consignment and tr.status<>'CANCELLED';
  if n>1 then raise exception using message='ADDRESS_MULTIPLE_TRIPS',errcode='P0001'; end if;
  select tr.* into t from app.trips tr join app.trip_consignments tc on tc.trip_id=tr.id
    where tc.consignment_id=p_consignment and tr.status<>'CANCELLED' for update of tr;
  select * into c from app.consignments where id=p_consignment for update;
  if not found then raise exception using message='ADDRESS_NOT_FOUND',errcode='P0001'; end if;
  if c.status not in ('PENDING','READY','ASSIGNED') or exists(select 1 from app.orders o where o.id=c.order_id and o.status not in ('PLACED','CONFIRMED'))
    then raise exception using message='ADDRESS_HANDOVER_BLOCKED',errcode='P0001'; end if;
  if t.id is not null and (t.status<>'PLANNED' or exists(select 1 from app.driver_assignments a
    where a.trip_id=t.id and a.status in ('PENDING_ACK','ACKNOWLEDGED','COMPLETED')) or exists(
      select 1 from app.resource_reservations rr join app.driver_assignments a on a.id=rr.assignment_id where a.trip_id=t.id and rr.active))
    then raise exception using message='ADDRESS_CANCEL_ASSIGNMENT_FIRST',errcode='P0001'; end if;
  select array_agg(x.id order by x.id) into ids from app.consignments x where x.id=c.id
    or x.id in(select tc.consignment_id from app.trip_consignments tc where tc.trip_id=t.id);
  perform id from app.consignments where id=any(ids) order by id for update;
  if exists(select 1 from app.consignments x where x.id=any(ids) and x.status not in ('PENDING','READY','ASSIGNED'))
    or exists(select 1 from app.pickup_handoff_codes p where p.consignment_id=any(ids) and p.consumed_at is not null)
    or exists(select 1 from app.load_events e where e.consignment_id=any(ids))
    or exists(select 1 from app.pool_route_revisions r where r.trip_id=t.id)
    then raise exception using message='ADDRESS_HANDOVER_BLOCKED',errcode='P0001'; end if;
  select o.buyer_business_id into buyer from app.orders o where o.id=c.order_id;
  select array_agg(distinct b order by b) into parties from (
    select x.seller_business_id b from app.consignments x where x.id=any(ids)
    union select o.buyer_business_id from app.consignments x join app.orders o on o.id=x.order_id where x.id=any(ids)
    union select r.owner_business_id from app.transport_requests r where r.consignment_id=any(ids) and r.status in ('ACCEPTED','ASSIGNED')
    union select t.owner_business_id where t.id is not null) p;
  if exists(select 1 from app.businesses b where b.id=any(parties) and b.status<>'ACTIVE')
    then raise exception using message='ADDRESS_PARTICIPANT_UNAVAILABLE',errcode='P0001'; end if;
  return jsonb_build_object('consignmentVersion',c.version,'tripId',t.id,'tripVersion',t.version,
    'consignmentIds',to_jsonb(ids),'businessIds',to_jsonb(parties),'buyerBusinessId',buyer,'destination',c.destination);
end $$;
revoke all on function app.predeparture_address_context(uuid) from public;

create function app.invalidate_predeparture_route(p_trip uuid,p_change uuid,p_reason text) returns void language plpgsql
security definer set search_path=pg_catalog,pg_temp as $$
begin
  insert into app.predeparture_route_revisions(trip_id,previous_trip_version,destination_change_id,previous_route,reason,created_by)
    select id,version,p_change,app.predeparture_route_snapshot(id),p_reason,app.actor_id() from app.trips where id=p_trip;
  delete from app.trip_leg_consignments where leg_id in(select id from app.route_legs where trip_id=p_trip);
  delete from app.route_legs where trip_id=p_trip;
  delete from app.route_stops where trip_id=p_trip;
  update app.trips set version=version+1,planned_vehicle_id=null where id=p_trip;
  insert into app.trip_events(trip_id,actor_user_id,kind,details) values(p_trip,app.actor_id(),'PREDEPARTURE_ROUTE_INVALIDATED',
    jsonb_build_object('destinationChangeId',p_change,'reason',p_reason,'requiresRoadReplan',true));
end $$;
revoke all on function app.invalidate_predeparture_route(uuid,uuid,text) from public;

create function app.invalidate_address_cargo(p_ids uuid[]) returns void language plpgsql
security definer set search_path=pg_catalog,pg_temp as $$
begin
  update app.freight_estimates set superseded_at=now() where consignment_id=any(p_ids)
    and superseded_at is null and source in ('CARRIER_QUOTE','PLATFORM_TARIFF');
  update app.pickup_handoff_codes set revoked_at=now() where consignment_id=any(p_ids)
    and consumed_at is null and revoked_at is null;
  update app.vehicle_capacity_holds set status='RELEASED' where status='ACTIVE' and transport_request_id in (
    select id from app.transport_requests where consignment_id=any(p_ids));
  update app.consignments set scheduled_delivery_at=null,estimated_delivery_at=null,routing_revision=routing_revision+1,version=version+1 where id=any(p_ids);
end $$;
revoke all on function app.invalidate_address_cargo(uuid[]) from public;

create function app.propose_destination_change(p_consignment uuid,p_expected integer,p_location uuid,p_version integer,p_reason text,p_side text default 'DESTINATION')
returns app.destination_change_requests language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare ctx jsonb; l app.business_location_versions; current_ver integer; result app.destination_change_requests; buyer uuid; initiator uuid;
begin
  if p_side is null or p_side not in ('ORIGIN','DESTINATION') then raise exception using message='ADDRESS_NOT_FOUND',errcode='P0001'; end if;
  select o.buyer_business_id,case when p_side='ORIGIN' then c.seller_business_id else o.buyer_business_id end into buyer,initiator
    from app.consignments c join app.orders o on o.id=c.order_id where c.id=p_consignment;
  if initiator is null or not app.address_owner(initiator) or not app.actor_has_capability(initiator,case when p_side='ORIGIN' then 'SELLER' else 'BUYER' end)
    then raise exception using message='ADDRESS_NOT_FOUND',errcode='P0001'; end if;
  ctx:=app.predeparture_address_context(p_consignment);
  if (ctx->>'consignmentVersion')::integer is distinct from p_expected then raise exception using message='ADDRESS_STALE',errcode='P0001'; end if;
  select b.current_version into current_ver from app.business_locations b where b.id=p_location and b.business_id=initiator
    and b.kind=case when p_side='ORIGIN' then 'PICKUP_GATE' else 'DELIVERY_GATE' end and b.archived_at is null for share;
  if current_ver is null then raise exception using message='ADDRESS_LOCATION_NOT_FOUND',errcode='P0001'; end if;
  if current_ver is distinct from p_version then raise exception using message='ADDRESS_LOCATION_STALE',errcode='P0001'; end if;
  select * into l from app.business_location_versions where location_id=p_location and version=p_version;
  if l.confirmation_status<>'USER_CONFIRMED' or l.latitude is null or l.longitude is null
    then raise exception using message='ADDRESS_LOCATION_UNCONFIRMED',errcode='P0001'; end if;
  if exists(select 1 from app.destination_change_requests where consignment_id=p_consignment and status='PENDING')
    then raise exception using message='ADDRESS_PENDING',errcode='P0001'; end if;
  insert into app.destination_change_requests(consignment_id,expected_consignment_version,trip_id,expected_trip_version,
    affected_consignment_ids,participant_business_ids,buyer_business_id,initiator_business_id,location_side,location_id,location_version,previous_location,proposed_location,reason,created_by)
  values(p_consignment,p_expected,(ctx->>'tripId')::uuid,(ctx->>'tripVersion')::integer,
    array(select jsonb_array_elements_text(ctx->'consignmentIds')::uuid),array(select jsonb_array_elements_text(ctx->'businessIds')::uuid),
    buyer,initiator,p_side,p_location,p_version,case when p_side='ORIGIN' then (select origin from app.consignments where id=p_consignment) else ctx->'destination' end,jsonb_strip_nulls(jsonb_build_object(
      'locationName',l.label,'city',lower(btrim(l.city)),'state',l.state,'district',l.district,'locality',l.locality,
      'address',coalesce(l.address_line,nullif(concat_ws(', ',l.building,l.gate,l.landmark),'')),'addressLine',l.address_line,
      'pincode',l.pin_code,'building',l.building,'gate',l.gate,'landmark',l.landmark,'instructions',l.instructions,
      'latitude',l.latitude,'longitude',l.longitude,'sourceLocationId',p_location,'sourceLocationVersion',p_version,
      'source',l.source,'precision',l.precision,'confirmationStatus',l.confirmation_status,'confirmedBy',l.confirmed_by,'confirmedAt',l.confirmed_at)),p_reason,app.actor_id())
    returning * into result;
  insert into app.destination_change_decisions(request_id,business_id,decision,note,actor_user_id)
    values(result.id,initiator,'APPROVE',p_reason,app.actor_id());
  insert into app.outbox_events(kind,aggregate_id,payload) values('DESTINATION_CHANGE_REQUESTED',result.id,
    jsonb_build_object('changeId',result.id,'consignmentId',p_consignment,'tripId',result.trip_id));
  return result;
end $$;
revoke all on function app.propose_destination_change(uuid,integer,uuid,integer,text,text) from public;
grant execute on function app.propose_destination_change(uuid,integer,uuid,integer,text,text) to vt_api;

-- Stored UNDECIDED is a new revision, never reuse an earlier bill's version.
alter table app.eway_decisions drop constraint eway_decisions_applicability_check;
alter table app.eway_decisions drop constraint eway_decisions_check;
alter table app.eway_decisions add constraint eway_decisions_applicability_check check(applicability in ('REQUIRED','NOT_REQUIRED','UNDECIDED'));
alter table app.eway_decisions add constraint eway_decisions_generator_check check(
  (applicability='REQUIRED' and generator_business_id is not null and generator_role is not null and generator_identifier is not null)
  or (applicability in ('NOT_REQUIRED','UNDECIDED') and generator_business_id is null and generator_role is null and generator_identifier is null));

create function app.decide_destination_change(p_request uuid,p_business uuid,p_expected integer,p_decision text,p_note text)
returns app.destination_change_requests language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare r app.destination_change_requests; ctx jsonb; ids uuid[];
begin
  select * into r from app.destination_change_requests where id=p_request;
  if not found or not (p_business=any(r.participant_business_ids)) or not app.address_owner(p_business)
    then raise exception using message='ADDRESS_NOT_FOUND',errcode='P0001'; end if;
  if p_decision is null or p_decision not in ('APPROVE','REJECT','CANCEL') then raise exception using message='ADDRESS_INVALID_DECISION',errcode='P0001'; end if;
  -- Lock order before request row, consistently with proposal and pickup paths.
  if p_decision='APPROVE' then ctx:=app.predeparture_address_context(r.consignment_id); end if;
  select * into r from app.destination_change_requests where id=p_request for update;
  if r.version is distinct from p_expected or r.status<>'PENDING' then raise exception using message='ADDRESS_STALE',errcode='P0001'; end if;
  if p_decision='CANCEL' and p_business<>r.initiator_business_id then raise exception using message='ADDRESS_NOT_FOUND',errcode='P0001'; end if;
  if p_note is null or length(btrim(p_note)) not between 20 and 1000 then raise exception using message='ADDRESS_INVALID_DECISION',errcode='P0001'; end if;
  if p_decision='APPROVE' then
    if (ctx->>'consignmentVersion')::integer<>r.expected_consignment_version
      or (ctx->>'tripId')::uuid is distinct from r.trip_id or (ctx->>'tripVersion')::integer is distinct from r.expected_trip_version
      or ctx->'consignmentIds'<>to_jsonb(r.affected_consignment_ids) or ctx->'businessIds'<>to_jsonb(r.participant_business_ids)
      then raise exception using message='ADDRESS_STALE',errcode='P0001'; end if;
    perform id from app.business_locations where id=r.location_id and current_version=r.location_version and archived_at is null for share;
    if not found then raise exception using message='ADDRESS_LOCATION_STALE',errcode='P0001'; end if;
  end if;
  if exists(select 1 from app.destination_change_decisions where request_id=r.id and business_id=p_business)
    and p_decision<>'CANCEL' then raise exception using message='ADDRESS_ALREADY_DECIDED',errcode='P0001'; end if;
  -- A buyer may cancel its own earlier proposal; keep that action in outbox audit.
  if p_decision<>'CANCEL' then
    insert into app.destination_change_decisions(request_id,business_id,decision,note,actor_user_id)
      values(r.id,p_business,p_decision,p_note,app.actor_id());
  end if;
  if p_decision='APPROVE' and not exists(select 1 from unnest(r.participant_business_ids) b(id)
    where not exists(select 1 from app.destination_change_decisions d where d.request_id=r.id and d.business_id=b.id and d.decision='APPROVE')) then
    ids:=r.affected_consignment_ids;
    if r.trip_id is not null then perform app.invalidate_predeparture_route(r.trip_id,r.id,p_note); end if;
    perform app.invalidate_address_cargo(ids);
    update app.consignments set destination=case when r.location_side='DESTINATION' then r.proposed_location ||
      coalesce((select jsonb_object_agg(key,value) from jsonb_each(destination) where key in
        ('contactName','contactPhone','contactRole','contactSource','contactAvailability','contactPhoneVerification','contactCapturedAt')),'{}'::jsonb) else destination end,
      origin=case when r.location_side='ORIGIN' then r.proposed_location ||
      coalesce((select jsonb_object_agg(key,value) from jsonb_each(origin) where key in
        ('contactName','contactPhone','contactRole','contactSource','contactAvailability','contactPhoneVerification','contactCapturedAt')),'{}'::jsonb) else origin end where id=r.consignment_id;
    update app.eway_bill_records set status='CANCELLED' where consignment_id=r.consignment_id
      and status in ('UPLOAD_PENDING','PARTY_SUPPLIED','MANUALLY_REVIEWED');
    update app.eway_decisions set applicability='UNDECIDED',reason='Destination changed; seller must record applicability for the revised shipment.',
      generator_business_id=null,generator_role=null,generator_identifier=null,version=version+1,decided_by=app.actor_id(),updated_at=now()
      where consignment_id=r.consignment_id;
    insert into app.eway_events(consignment_id,kind,actor_user_id,details) values(r.consignment_id,'DECIDED',app.actor_id(),
      jsonb_build_object('reason','DESTINATION_CHANGED','changeId',r.id,'portalCancellation',false));
    update app.destination_change_requests set status='APPLIED',resolved_at=now() where id=r.id;
  elsif p_decision in ('REJECT','CANCEL') then
    update app.destination_change_requests set status=case when p_decision='REJECT' then 'REJECTED' else 'CANCELLED' end,resolved_at=now() where id=r.id;
  end if;
  update app.destination_change_requests set version=version+1 where id=r.id returning * into r;
  insert into app.outbox_events(kind,aggregate_id,payload) values('DESTINATION_CHANGE_UPDATED',r.id,
    jsonb_build_object('changeId',r.id,'consignmentId',r.consignment_id,'tripId',r.trip_id,'businessId',p_business,
      'decision',p_decision,'note',p_note,'actorUserId',app.actor_id(),'status',r.status));
  return r;
end $$;
revoke all on function app.decide_destination_change(uuid,uuid,integer,text,text) from public;
grant execute on function app.decide_destination_change(uuid,uuid,integer,text,text) to vt_api;

create function app.remediate_predeparture_route(p_trip uuid,p_expected integer,p_reason text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare c uuid; ctx jsonb; ids uuid[]; version integer;
begin
  if not exists(select 1 from app.trips t where t.id=p_trip and app.address_owner(t.owner_business_id) and app.actor_has_capability(t.owner_business_id,'FLEET_OPERATOR'))
    then raise exception using message='ADDRESS_NOT_FOUND',errcode='P0001'; end if;
  select consignment_id into c from app.trip_consignments where trip_id=p_trip order by consignment_id limit 1;
  if c is null then raise exception using message='ADDRESS_NO_CARGO',errcode='P0001'; end if;
  ctx:=app.predeparture_address_context(c);
  if (ctx->>'tripId')::uuid is distinct from p_trip or (ctx->>'tripVersion')::integer is distinct from p_expected
    then raise exception using message='ADDRESS_STALE',errcode='P0001'; end if;
  if not exists(select 1 from app.route_stops where trip_id=p_trip) then raise exception using message='ADDRESS_NO_ROUTE',errcode='P0001'; end if;
  ids:=array(select jsonb_array_elements_text(ctx->'consignmentIds')::uuid);
  -- A route reset changes no booked gate or measurement. Commercial quotes are
  -- withdrawn, never repriced/accepted automatically. Counterpart approval is
  -- still required through the existing new-quote acceptance before dispatch.
  perform app.invalidate_predeparture_route(p_trip,null,p_reason);
  perform app.invalidate_address_cargo(ids);
  insert into app.outbox_events(kind,aggregate_id,payload) values('PREDEPARTURE_ROUTE_RESET',p_trip,
    jsonb_build_object('tripId',p_trip,'requiresFreightAcceptance',true));
  select t.version into version from app.trips t where t.id=p_trip;
  return jsonb_build_object('tripId',p_trip,'version',version,'requiresRoadReplan',true,'requiresFreightAcceptance',true);
end $$;
revoke all on function app.remediate_predeparture_route(uuid,integer,text) from public;
grant execute on function app.remediate_predeparture_route(uuid,integer,text) to vt_api;

-- A revoked, never-consumed code must not permanently prevent fresh pricing
-- following an approved pre-handover correction. Consumed codes always block.
create or replace function app.freight_pickup_started(p_order_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select exists(select 1 from app.pickup_handoff_codes p join app.consignments c on c.id=p.consignment_id
    where c.order_id=p_order_id and (p.consumed_at is not null or p.revoked_at is null))
    or exists(select 1 from app.load_events e join app.consignments c on c.id=e.consignment_id where c.order_id=p_order_id)
$$;

create or replace function app.lock_invited_quote_order(p_order_id uuid,p_invitation_id uuid) returns boolean
language plpgsql volatile security definer set search_path=pg_catalog,pg_temp as $$
declare quotable boolean;
begin
  select o.status in ('PLACED','CONFIRMED') and not app.freight_pickup_started(o.id) into quotable
    from app.orders o join app.consignments c on c.order_id=o.id
    join app.freight_quote_invitations i on i.consignment_id=c.id
    where o.id=p_order_id and i.id=p_invitation_id and app.actor_member(i.fleet_business_id) for update of o;
  return coalesce(quotable,false);
end $$;

create function app.corrected_freight_carrier(p_consignment uuid) returns uuid
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select t.owner_business_id from app.consignments c join app.orders o on o.id=c.order_id
    join app.trip_consignments tc on tc.consignment_id=c.id join app.trips t on t.id=tc.trip_id
    where c.id=p_consignment and c.routing_revision>0 and c.status='ASSIGNED' and t.status='PLANNED'
      and app.actor_member(o.buyer_business_id) order by t.id limit 1
$$;
revoke all on function app.corrected_freight_carrier(uuid) from public;
grant execute on function app.corrected_freight_carrier(uuid) to vt_api;
