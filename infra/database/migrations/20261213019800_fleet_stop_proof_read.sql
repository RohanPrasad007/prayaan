-- Fleet may resolve only already-linked ready stop proof, not browse raw Driver evidence.
create function app.fleet_stop_proof_media(p_trip_id uuid)
returns table(evidence_id uuid,media_asset_id uuid)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select e.id,e.media_asset_id
 from app.evidence_records e join app.media_assets m
 on m.id=e.media_asset_id and m.trip_id=e.trip_id and m.status='READY'
 where e.trip_id=p_trip_id and app.actor_trip_owner(p_trip_id)
 and (exists(select 1 from app.trip_events v where v.trip_id=p_trip_id
   and v.kind in('POOL_STOP_PREPARED','POOL_STOP_COMPLETED') and v.details->>'evidenceId'=e.id::text)
  or exists(select 1 from app.load_events l where l.trip_id=p_trip_id and l.kind='LOAD'
   and l.evidence_id=e.id and l.status in('RECORDED','RESOLVED')));
$$;
revoke all on function app.fleet_stop_proof_media(uuid) from public;
grant execute on function app.fleet_stop_proof_media(uuid) to prayaan_api;
comment on function app.fleet_stop_proof_media(uuid) is
 'Selected trip owner only: ready proof linked to a prepared/completed stop or resolved pickup measurement. No raw evidence policy expansion.';
