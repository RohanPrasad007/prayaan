-- An accepted offer can become one order. Preserve the exact accepted version
-- beside the commercial line snapshot and reject a second conversion.
alter table app.orders add column offer_id uuid references app.offers(id);
alter table app.orders add column offer_version_id uuid references app.offer_versions(id);
create unique index orders_offer_unique on app.orders (offer_id) where offer_id is not null;
alter table app.order_items add column offer_version_id uuid references app.offer_versions(id);
create index order_items_offer_version_idx on app.order_items (offer_version_id)
  where offer_version_id is not null;

create function app.guard_offer_runtime_update() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
declare responder uuid;
begin
  if current_user <> 'vt_api' then return new; end if;
  if (old.public_ref,old.lot_id,old.seller_business_id,old.buyer_business_id,
      old.valid_until,old.currency,old.created_by_auth_user_id,old.created_at)
     is distinct from
     (new.public_ref,new.lot_id,new.seller_business_id,new.buyer_business_id,
      new.valid_until,new.currency,new.created_by_auth_user_id,new.created_at) then
    raise exception 'Offer identity and validity are immutable' using errcode='23514';
  end if;
  if old.proposed_by_business_id=old.seller_business_id then
    responder := old.buyer_business_id;
  else
    responder := old.seller_business_id;
  end if;
  if old.status='DRAFT' and new.status='OPEN' then
    if not app.actor_member(old.seller_business_id) or new.version<>old.version
      or new.total_minor<>old.total_minor or new.proposed_by_business_id<>old.proposed_by_business_id
      or new.accepted_version_id is not null then
      raise exception 'Invalid offer publish' using errcode='23514';
    end if;
  elsif old.status in ('OPEN','COUNTERED') and new.status='COUNTERED' then
    if not app.actor_member(responder) or new.version<>old.version+1
      or new.proposed_by_business_id<>responder or new.accepted_version_id is not null then
      raise exception 'Invalid offer counterproposal' using errcode='23514';
    end if;
  elsif old.status in ('OPEN','COUNTERED') and new.status in ('ACCEPTED','REJECTED') then
    if not app.actor_member(responder) or new.version<>old.version
      or new.total_minor<>old.total_minor or new.proposed_by_business_id<>old.proposed_by_business_id
      or (new.status='ACCEPTED' and not exists (
        select 1 from app.offer_versions v where v.id=new.accepted_version_id
          and v.offer_id=old.id and v.version_number=old.version))
      or (new.status='REJECTED' and new.accepted_version_id is not null) then
      raise exception 'Invalid offer response' using errcode='23514';
    end if;
  elsif old.status in ('DRAFT','OPEN') and new.status='WITHDRAWN' then
    if not app.actor_member(old.seller_business_id) or new.version<>old.version
      or new.total_minor<>old.total_minor or new.proposed_by_business_id<>old.proposed_by_business_id
      or new.accepted_version_id is not null then
      raise exception 'Invalid offer withdrawal' using errcode='23514';
    end if;
  else
    raise exception 'Invalid offer transition' using errcode='23514';
  end if;
  return new;
end $$;
create trigger offer_runtime_update_guard before update on app.offers
for each row execute function app.guard_offer_runtime_update();
