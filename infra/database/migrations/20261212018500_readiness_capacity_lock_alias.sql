-- Forward correction: disambiguate the SQL lock alias from the result record.
-- Only the participating active Seller may obtain this cargo's capacity context.
-- Definer reads lock Fleet-owned rows without granting Seller mutation authority.
create or replace function app.lock_readiness_capacity_context(p_consignment_id uuid) returns jsonb
language plpgsql volatile security definer set search_path=pg_catalog,pg_temp as $$
declare c record; v record; leg record; vehicle_rows jsonb:='[]'::jsonb; leg_rows jsonb; peer_weight numeric; peer_volume numeric; peer_packages numeric; incomplete boolean;
begin
 select * into c from app.consignments where id=p_consignment_id;
 if not found or not exists(select 1 from app.business_memberships m join app.businesses b on b.id=m.business_id join app.business_capabilities cap on cap.business_id=b.id where m.auth_user_id=app.actor_id() and m.business_id=c.seller_business_id and m.status='ACTIVE' and b.status='ACTIVE' and cap.capability='SELLER' and cap.status='ACTIVE') then raise exception using errcode='42501',message='Seller capacity context denied'; end if;
 perform t.id from app.trips t join app.trip_consignments tc on tc.trip_id=t.id where tc.consignment_id=p_consignment_id and t.status not in ('CANCELLED','DELIVERED') order by t.id for update of t;
 perform locked_vehicle.id from app.vehicles locked_vehicle join app.trips t on t.planned_vehicle_id=locked_vehicle.id join app.trip_consignments tc on tc.trip_id=t.id where tc.consignment_id=p_consignment_id and t.status not in ('CANCELLED','DELIVERED') order by locked_vehicle.id for share of locked_vehicle;
 perform id from app.consignments where id=p_consignment_id for update;
 for v in select vehicle.*,t.id as trip_id from app.trip_consignments tc join app.trips t on t.id=tc.trip_id join app.vehicles vehicle on vehicle.id=t.planned_vehicle_id where tc.consignment_id=p_consignment_id and t.status not in ('CANCELLED','DELIVERED') order by t.id loop
  leg_rows:='[]'::jsonb;
  for leg in select l.* from app.route_legs l join app.trip_leg_consignments mine on mine.leg_id=l.id where mine.consignment_id=p_consignment_id and l.trip_id=v.trip_id order by l.sequence for share of l loop
   perform peer.id from app.trip_leg_consignments membership join app.consignments peer on peer.id=membership.consignment_id where membership.leg_id=leg.id and peer.id<>p_consignment_id and peer.status<>'CANCELLED' order by peer.id for share of peer;
   select coalesce(sum(peer.weight_kg),0),coalesce(sum(peer.volume_m3),0),coalesce(sum(peer.package_equivalent),0),coalesce(bool_or(peer.weight_kg is null or peer.volume_m3 is null or (peer.package_equivalent is null and (peer.packing_version is null or peer.package_count is null))),false)
    into peer_weight,peer_volume,peer_packages,incomplete from app.trip_leg_consignments membership join app.consignments peer on peer.id=membership.consignment_id where membership.leg_id=leg.id and peer.id<>p_consignment_id and peer.status<>'CANCELLED';
   leg_rows:=leg_rows||jsonb_build_array(jsonb_build_object('sequence',leg.sequence,'reviewed',leg.cargo_fit_reviewed_at is not null and leg.cargo_fit_reviewed_by is not null,'weight',peer_weight,'volume',peer_volume,'packages',peer_packages,'incomplete',incomplete));
  end loop;
  vehicle_rows:=vehicle_rows||jsonb_build_array(jsonb_build_object('trip_id',v.trip_id,'body_type',v.body_type,'body_type_code',v.body_type_code,'refrigerated',v.refrigerated,'hazmat_permitted',v.hazmat_permitted,'max_cargo_length_m',v.max_cargo_length_m,'payload_kg',v.payload_kg,'volume_m3',v.volume_m3,'package_capacity',v.package_capacity,'legs',leg_rows));
 end loop;
 return jsonb_build_object('assignments',vehicle_rows);
end $$;
revoke all on function app.lock_readiness_capacity_context(uuid) from public;
grant execute on function app.lock_readiness_capacity_context(uuid) to prayaan_api;
