-- A longer approved gate correction may exceed the old route's time window.
-- Let the Fleet set a new window only after an audited reset, before replanning.
create function app.set_corrected_trip_window(p_trip uuid,p_expected integer,p_start timestamptz,p_end timestamptz,p_reason text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare c uuid; ctx jsonb; prior app.trips; result app.trips;
begin
  if not exists(select 1 from app.trips t where t.id=p_trip and app.address_owner(t.owner_business_id)
    and app.actor_has_capability(t.owner_business_id,'FLEET_OPERATOR'))
    then raise exception using message='ADDRESS_NOT_FOUND',errcode='P0001'; end if;
  if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end)
    or p_start<now() or p_end<=p_start or p_end-p_start>interval '90 days'
    or p_reason is null or length(btrim(p_reason)) not between 20 and 1000
    then raise exception using message='ADDRESS_INVALID_WINDOW',errcode='P0001'; end if;
  select consignment_id into c from app.trip_consignments where trip_id=p_trip order by consignment_id limit 1;
  if c is null then raise exception using message='ADDRESS_NO_CARGO',errcode='P0001'; end if;
  ctx:=app.predeparture_address_context(c);
  if (ctx->>'tripId')::uuid is distinct from p_trip or (ctx->>'tripVersion')::integer is distinct from p_expected
    then raise exception using message='ADDRESS_STALE',errcode='P0001'; end if;
  if not exists(select 1 from app.predeparture_route_revisions where trip_id=p_trip)
    or exists(select 1 from app.route_stops where trip_id=p_trip)
    then raise exception using message='ADDRESS_RESET_REQUIRED',errcode='P0001'; end if;
  select * into prior from app.trips where id=p_trip;
  update app.trips set planned_start_at=p_start,planned_end_at=p_end,version=version+1 where id=p_trip returning * into result;
  insert into app.trip_events(trip_id,actor_user_id,kind,details) values(p_trip,app.actor_id(),'CORRECTED_TRIP_WINDOW_SET',
    jsonb_build_object('previousStart',prior.planned_start_at,'previousEnd',prior.planned_end_at,
      'plannedStartAt',p_start,'plannedEndAt',p_end,'reason',p_reason,'previousTripVersion',prior.version));
  return jsonb_build_object('tripId',p_trip,'version',result.version,'plannedStartAt',p_start,'plannedEndAt',p_end);
end $$;
revoke all on function app.set_corrected_trip_window(uuid,integer,timestamptz,timestamptz,text) from public;
grant execute on function app.set_corrected_trip_window(uuid,integer,timestamptz,timestamptz,text) to vt_api;
