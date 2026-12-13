-- Close the temporary buyer stand-in path introduced by migration 088.
-- Historical DEMO_BUYER_CONFIRMED values remain readable for audit.
drop policy if exists pickup_handoff_create on app.pickup_handoff_codes;
create policy pickup_handoff_create on app.pickup_handoff_codes for insert to vt_api
  with check (issued_by_auth_user_id=app.actor_id() and exists (
    select 1 from app.consignments c where c.id=consignment_id
      and app.actor_member(c.seller_business_id)));
