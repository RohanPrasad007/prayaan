-- A seller's draft is not shared with the named buyer until publish.
create or replace function app.actor_offer_visible(target_offer_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (
    select 1 from app.offers o where o.id=$1
      and (app.actor_member(o.seller_business_id)
        or (o.status<>'DRAFT' and app.actor_member(o.buyer_business_id)))
  )
$$;
drop policy offers_read on app.offers;
create policy offers_read on app.offers for select to vt_api
  using (app.actor_member(seller_business_id)
    or (status<>'DRAFT' and app.actor_member(buyer_business_id)));
