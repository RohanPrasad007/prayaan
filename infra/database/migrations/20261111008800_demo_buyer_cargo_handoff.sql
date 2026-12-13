-- Preserve the provenance of simulated buyer-confirmed cargo measurements.
alter table app.consignments drop constraint consignments_cargo_measurement_source_check;
alter table app.consignments add constraint consignments_cargo_measurement_source_check
  check (cargo_measurement_source in ('PROVISIONAL','SELLER_CONFIRMED','DEMO_BUYER_CONFIRMED'));

-- The API grants this route only in simulated mode. RLS still requires the
-- actor to be the order's buyer or the seller and the code to belong to them.
drop policy pickup_handoff_create on app.pickup_handoff_codes;
create policy pickup_handoff_create on app.pickup_handoff_codes for insert to vt_api
  with check (issued_by_auth_user_id=app.actor_id() and exists (
    select 1 from app.consignments c where c.id=consignment_id
      and (app.actor_member(c.seller_business_id) or app.actor_consignment_buyer(c.id))));
