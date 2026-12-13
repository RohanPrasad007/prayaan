-- Preserve historical measurements. New profile readiness stores provenance only.
alter table app.consignments drop constraint consignments_cargo_measurement_source_check;
alter table app.consignments add constraint consignments_cargo_measurement_source_check
  check(cargo_measurement_source in ('PROVISIONAL','SELLER_CONFIRMED','DEMO_BUYER_CONFIRMED','SELLER_DECLARED_PLANNING','SELLER_PROFILE_CONFIRMED','SELLER_SHIPMENT_PACKING_CONFIRMED'));
alter table app.consignments add column packing_confirmed_at timestamptz;
alter table app.consignments add column packing_confirmed_by text references better_auth."user"(id) on delete restrict;
alter table app.load_weight_assessments drop constraint load_weight_assessments_baseline_kind_check;
alter table app.load_weight_assessments add constraint load_weight_assessments_baseline_kind_check
  check(baseline_kind in ('ORDERED','LOADED','PROFILE_ALLOWANCE'));
comment on column app.consignments.cargo_measurement_source is 'Profile-confirmed sources are conservative physical allowances, not actual measured weights. Historical sources remain unchanged.';

-- Same immutable booking calculator/guards, updated confirmation metadata only.
create or replace function app.initialize_lot_packing(p_consignment_id uuid) returns jsonb
language plpgsql volatile security definer set search_path=pg_catalog,pg_temp as $$
declare cargo record; item record; profile record; snapshots jsonb:='[]'::jsonb;
 packages numeric; count_total numeric:=0; grams numeric:=0; volume_mm3 numeric:=0; floor_mm2 numeric:=0;
 partial boolean:=false; order_id uuid;
begin
 select c.order_id into order_id from app.consignments c where c.id=p_consignment_id;
 if order_id is null or not app.actor_order_buyer(order_id) then raise exception using errcode='42501',message='Only the order buyer can initialize booked packing'; end if;
 perform 1 from app.orders o where o.id=order_id and o.status='PLACED' for update;
 if not found then raise exception using errcode='P0001',message='PACKING_PLAN_LOCKED';end if;
 select * into cargo from app.consignments c where c.id=p_consignment_id for update;
 if cargo.status<>'PENDING' or cargo.packing_version is not null or cargo.is_cargo_ready then raise exception using errcode='P0001',message='PACKING_ALREADY_INITIALIZED'; end if;
 -- Same stable lot order as order stock reservation / listing updates.
 perform 1 from app.product_lots l where l.id in(select i.lot_id from app.order_items i where i.order_id=cargo.order_id and i.seller_business_id=cargo.seller_business_id) order by l.id for share;
 for item in select i.* from app.order_items i where i.order_id=cargo.order_id and i.seller_business_id=cargo.seller_business_id order by i.id loop
  select p.id,p.archived_at,p.sale_unit_code,v.* into profile
   from app.lot_packing_profiles lp join app.seller_packing_profiles p on p.id=lp.profile_id
   join app.seller_packing_profile_versions v on v.profile_id=p.id and v.version=lp.profile_version
   where lp.lot_id=item.lot_id and lp.is_default and lp.seller_business_id=cargo.seller_business_id
    and p.seller_business_id=cargo.seller_business_id and p.sale_unit_code=item.unit_code and p.archived_at is null
   for share of p;
  if not found then raise exception using errcode='P0001',message='LISTING_PACKING_REQUIRED'; end if;
  packages:=ceil(item.quantity/profile.units_per_pack);
  if packages<=0 or packages>100000 then raise exception using errcode='P0001',message='PACKING_PLAN_TOO_LARGE'; end if;
  count_total:=count_total+packages;grams:=grams+packages*profile.gross_weight_grams;
  volume_mm3:=volume_mm3+packages*profile.length_mm::numeric*profile.width_mm*profile.height_mm;
  if not profile.stackable then floor_mm2:=floor_mm2+packages*profile.length_mm::numeric*profile.width_mm;end if;
  partial:=partial or mod(item.quantity,profile.units_per_pack)<>0;
  snapshots:=snapshots||jsonb_build_array(jsonb_build_object('orderItemId',item.id,'lotId',item.lot_id,
   'profileId',profile.profile_id,'profileVersion',profile.version,'saleUnitCode',item.unit_code,
   'quantity',item.quantity::text,'unitsPerPack',profile.units_per_pack::text,
   'packageType',profile.package_type,'lengthMm',profile.length_mm,'widthMm',profile.width_mm,
   'heightMm',profile.height_mm,'grossWeightGrams',profile.gross_weight_grams,'stackable',profile.stackable,
   'maxStackHeightMm',profile.max_stack_height_mm,'source','LISTING_DEFAULT'));
 end loop;
 if jsonb_array_length(snapshots)=0 then raise exception using errcode='P0001',message='ORDER_ITEMS_MISSING';end if;
 if count_total>100000 or grams>100000000 or volume_mm3>1000000000000 or jsonb_array_length(snapshots)>100 then raise exception using errcode='P0001',message='PACKING_PLAN_TOO_LARGE';end if;
 insert into app.consignment_packing_versions(consignment_id,version,lines,package_count,gross_weight_kg_upper_bound,volume_m3,non_stackable_floor_m2,has_partial_pack,declared_by)
 values(p_consignment_id,1,snapshots,count_total,grams/1000,ceil(volume_mm3/100000)/10000,floor_mm2/1000000,partial,app.actor_id());
 update app.consignments set packing_version=1,weight_kg=grams/1000,volume_m3=ceil(volume_mm3/100000)/10000,
  package_count=count_total,package_equivalent=null,cargo_measurement_source='SELLER_DECLARED_PLANNING',version=version+1
  where id=p_consignment_id;
 return jsonb_build_object('consignmentId',p_consignment_id,'packingVersion',1,'measurementSource','SELLER_DECLARED_PLANNING','finalPackedMeasurementRequired',false);
end
$$;
