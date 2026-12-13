-- Buyer-initiated trade offers and explicit wholesale units.
insert into app.units (code,dimension,to_base_factor) values
  ('MT','MASS',1000),('QUINTAL','MASS',100),
  ('BAG','COUNT',1),('BOX','COUNT',1),('CARTON','COUNT',1)
on conflict (code) do nothing;

drop policy offers_create on app.offers;
create policy offers_create on app.offers for insert to vt_api
  with check (created_by_auth_user_id=app.actor_id()
    and seller_business_id<>buyer_business_id
    and proposed_by_business_id in (seller_business_id,buyer_business_id)
    and ((app.actor_member(seller_business_id) and app.actor_has_capability(seller_business_id,'SELLER')
      and proposed_by_business_id=seller_business_id)
      or (app.actor_member(buyer_business_id) and app.actor_has_capability(buyer_business_id,'BUYER')
      and proposed_by_business_id=buyer_business_id))
    and exists (select 1 from app.businesses b join app.business_capabilities c on c.business_id=b.id
      where b.id=buyer_business_id and b.status='ACTIVE' and c.capability='BUYER' and c.status='ACTIVE')
    and exists (select 1 from app.product_lots l where l.id=lot_id and l.seller_business_id=seller_business_id and l.status='PUBLISHED')
    and status in ('DRAFT','OPEN') and version=1 and accepted_version_id is null);

create policy notifications_recipient_update on app.notifications for update to vt_api
  using (auth_user_id=app.actor_id()) with check (auth_user_id=app.actor_id());
