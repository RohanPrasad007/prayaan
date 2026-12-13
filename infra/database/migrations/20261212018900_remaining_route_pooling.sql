-- Forward-only multi-revision pooling. Prior revisions and physical history remain intact.
alter table app.pool_route_revisions drop constraint pool_route_revisions_trip_id_key;
alter table app.pool_route_revisions drop constraint pool_route_revisions_transport_request_id_key;
alter table app.pool_route_revisions add column operation text not null default 'ADD'
  check(operation in ('ADD','REMOVE','REPLAN'));
create unique index pool_route_revision_version on app.pool_route_revisions(trip_id,trip_version);
create index pool_route_revision_latest on app.pool_route_revisions(trip_id,trip_version desc,created_at desc,id desc);
-- A request can have repeated audited release/reassignment history, but cargo may
-- belong to only one current trip. Existing duplication fails this migration; no repair is implicit.
create unique index one_trip_per_consignment on app.trip_consignments(consignment_id);

grant delete on app.route_stops,app.trip_consignments to prayaan_api;
create policy route_stops_pool_delete on app.route_stops for delete to prayaan_api
  using(app.actor_trip_owner(trip_id) and not exists(
    select 1 from app.trip_events e where e.trip_id=route_stops.trip_id
      and e.kind='POOL_STOP_COMPLETED' and e.details->>'stopId'=route_stops.id::text));
create policy trip_cargo_release_unpicked on app.trip_consignments for delete to prayaan_api
  using(app.actor_trip_owner(trip_id)
    and not exists(select 1 from app.load_events e where e.trip_id=trip_consignments.trip_id and e.consignment_id=trip_consignments.consignment_id)
    and not exists(select 1 from app.pickup_handoff_codes h where h.trip_id=trip_consignments.trip_id and h.consignment_id=trip_consignments.consignment_id and h.consumed_at is not null));

create function app.guard_pool_stop_history() returns trigger
language plpgsql set search_path=pg_catalog,pg_temp as $$
begin
  if exists(select 1 from app.trip_events e where e.trip_id=old.trip_id
      and e.kind='POOL_STOP_COMPLETED' and e.details->>'stopId'=old.id::text) then
    if tg_op='DELETE' then raise exception 'Completed pool stop is immutable' using errcode='23514'; end if;
    if (new.trip_id,new.id,new.kind,new.address,new.sequence) is distinct from (old.trip_id,old.id,old.kind,old.address,old.sequence) then
      raise exception 'Completed pool stop is immutable' using errcode='23514';
    end if;
  end if;
  if tg_op='DELETE' then return old; end if; return new;
end $$;
create trigger preserve_pool_stop_history before update or delete on app.route_stops
  for each row execute function app.guard_pool_stop_history();

create function app.guard_pool_leg_history() returns trigger
language plpgsql set search_path=pg_catalog,pg_temp as $$
declare tid uuid; destination uuid;
begin
  if tg_op<>'INSERT' then
    if tg_table_name='route_legs' then tid:=old.trip_id;destination:=old.to_stop_id;
    else select l.trip_id,l.to_stop_id into tid,destination from app.route_legs l where l.id=old.leg_id; end if;
    if exists(select 1 from app.trip_events e where e.trip_id=tid and e.kind='POOL_STOP_COMPLETED' and e.details->>'stopId'=destination::text) then
      raise exception 'Completed pool leg and freight allocation are immutable' using errcode='23514';
    end if;
  end if;
  if tg_op<>'DELETE' then
    if tg_table_name='route_legs' then tid:=new.trip_id;destination:=new.to_stop_id;
    else select l.trip_id,l.to_stop_id into tid,destination from app.route_legs l where l.id=new.leg_id; end if;
    if exists(select 1 from app.trip_events e where e.trip_id=tid and e.kind='POOL_STOP_COMPLETED' and e.details->>'stopId'=destination::text) then
      raise exception 'Cannot append or move freight allocation into completed history' using errcode='23514';
    end if;
  end if;
  if tg_op='DELETE' then return old; end if; return new;
end $$;
create trigger preserve_pool_leg_history before insert or update or delete on app.route_legs
  for each row execute function app.guard_pool_leg_history();
create trigger preserve_pool_allocation_history before insert or update or delete on app.trip_leg_consignments
  for each row execute function app.guard_pool_leg_history();
revoke all on function app.guard_pool_stop_history(),app.guard_pool_leg_history() from public;
