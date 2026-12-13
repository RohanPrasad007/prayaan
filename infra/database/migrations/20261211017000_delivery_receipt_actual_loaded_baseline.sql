-- Receiver handover acknowledges what was actually carried. An ordered-to-loaded
-- discrepancy remains REVIEW_REQUIRED, not implicitly resolved by this receipt.
-- Transit/unload discrepancies still require recorded or explicitly resolved UNLOAD.
create or replace function app.consignment_delivery_receipt_ready(p_trip uuid,p_consignment uuid)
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
revoke all on function app.consignment_delivery_receipt_ready(uuid,uuid) from public;
grant execute on function app.consignment_delivery_receipt_ready(uuid,uuid) to vt_api;
