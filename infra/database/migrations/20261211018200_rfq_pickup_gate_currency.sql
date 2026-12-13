-- An awarded buyer may validate its accepted pickup snapshot without reading a seller's private gate library.
create function app.rfq_bid_pickup_is_current(p_bid uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare bid record; gate record;
begin
  select b.origin_location,b.seller_business_id into bid
  from app.rfq_bids b join app.rfqs r on r.id=b.rfq_id
  where b.id=p_bid and b.status='ACCEPTED' and r.status='AWARDED' and r.awarded_bid_id=b.id
    and (app.actor_member(r.buyer_business_id) or app.actor_member(b.seller_business_id))
  for share of b,r;
  if not found then return false; end if;
  if bid.origin_location is null then return true; end if;
  select l.current_version,v.confirmation_status,v.latitude,v.longitude into gate
  from app.business_locations l join app.business_location_versions v
    on v.location_id=l.id and v.version=l.current_version
  where l.id=(bid.origin_location->>'sourceLocationId')::uuid
    and l.business_id=bid.seller_business_id and l.kind='PICKUP_GATE' and l.archived_at is null
  for share of l;
  return coalesce(gate.current_version=(bid.origin_location->>'sourceLocationVersion')::integer
    and gate.confirmation_status='USER_CONFIRMED' and gate.latitude is not null and gate.longitude is not null,false);
end $$;
revoke all on function app.rfq_bid_pickup_is_current(uuid) from public;
grant execute on function app.rfq_bid_pickup_is_current(uuid) to prayaan_api;
