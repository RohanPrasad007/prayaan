-- Seller-owned, version-pinned listing packing. Existing lots are not fabricated.
alter table app.product_lots add constraint product_lots_packing_scope_uq unique(id,seller_business_id,unit_code);
alter table app.seller_packing_profiles add constraint seller_profiles_packing_scope_uq unique(id,seller_business_id,sale_unit_code);
create table app.lot_packing_profiles (
 lot_id uuid not null,
 seller_business_id uuid not null,
 sale_unit_code text not null,
 profile_id uuid not null,
 profile_version integer not null check(profile_version>0),
 is_default boolean not null default false,
 linked_by text not null references better_auth."user"(id) on delete restrict,
 linked_at timestamptz not null default now(),
 primary key(lot_id,profile_id),
 foreign key(lot_id,seller_business_id,sale_unit_code) references app.product_lots(id,seller_business_id,unit_code) on delete restrict,
 foreign key(profile_id,seller_business_id,sale_unit_code) references app.seller_packing_profiles(id,seller_business_id,sale_unit_code) on delete restrict,
 foreign key(profile_id,profile_version) references app.seller_packing_profile_versions(profile_id,version) on delete restrict
);
create unique index lot_packing_one_default_idx on app.lot_packing_profiles(lot_id) where is_default;
create index lot_packing_profile_version_idx on app.lot_packing_profiles(profile_id,profile_version);
create index lot_packing_seller_idx on app.lot_packing_profiles(seller_business_id);
create index lot_packing_linked_by_idx on app.lot_packing_profiles(linked_by);
alter table app.lot_packing_profiles enable row level security;
grant select,insert,delete on app.lot_packing_profiles to vt_api;
create policy lot_packing_read on app.lot_packing_profiles for select to vt_api using(app.actor_member(seller_business_id));
create policy lot_packing_insert on app.lot_packing_profiles for insert to vt_api with check(app.actor_member(seller_business_id) and linked_by=app.actor_id());
create policy lot_packing_delete on app.lot_packing_profiles for delete to vt_api using(app.actor_member(seller_business_id));

-- Expose only explicitly linked physical declarations, never the seller's private
-- profile library or creator identities. Published catalogue readers can see these.
create function app.lot_packing_view(p_lot_id uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'profileId',p.id,'profileVersion',v.version,'isDefault',l.is_default,
  'name',p.name,'saleUnitCode',p.sale_unit_code,'archived',p.archived_at is not null,
  'declaration',jsonb_build_object('unitsPerPack',v.units_per_pack::text,'packageType',v.package_type,
   'lengthMm',v.length_mm,'widthMm',v.width_mm,'heightMm',v.height_mm,
   'grossWeightGrams',v.gross_weight_grams,'stackable',v.stackable,'maxStackHeightMm',v.max_stack_height_mm)
 ) order by l.is_default desc,p.id),'[]'::jsonb)
 from app.lot_packing_profiles l
 join app.seller_packing_profiles p on p.id=l.profile_id
 join app.seller_packing_profile_versions v on v.profile_id=l.profile_id and v.version=l.profile_version
 join app.product_lots lot on lot.id=l.lot_id
 join app.businesses b on b.id=lot.seller_business_id
 where l.lot_id=p_lot_id and (app.actor_member(lot.seller_business_id)
  or (lot.status='PUBLISHED' and b.status='ACTIVE'))
$$;
revoke all on function app.lot_packing_view(uuid) from public;
grant execute on function app.lot_packing_view(uuid) to vt_api;

-- Buyer may snapshot only real default declarations for its own new consignment.
-- Inputs cannot supply fabricated lines, totals or profile ownership.
create function app.initialize_lot_packing(p_consignment_id uuid) returns jsonb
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
 return jsonb_build_object('consignmentId',p_consignment_id,'packingVersion',1,'measurementSource','SELLER_DECLARED_PLANNING','finalPackedMeasurementRequired',true);
end
$$;
revoke all on function app.initialize_lot_packing(uuid) from public;
grant execute on function app.initialize_lot_packing(uuid) to vt_api;
