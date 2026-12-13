-- Open marketplace discovery is available to every active fleet business.
-- Keep the request, consignment and order checks inside the definer function:
-- it is the RLS predicate for pooled request reads and claims.
create or replace function app.actor_pool_request_eligible(consignment_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select exists (
    select 1 from app.business_memberships m
    join app.businesses b on b.id=m.business_id and b.status='ACTIVE'
    join app.business_capabilities cap on cap.business_id=b.id
      and cap.capability='FLEET_OPERATOR' and cap.status='ACTIVE'
    join app.consignments c on c.id=$1 and c.status in ('PENDING','READY')
    join app.orders o on o.id=c.order_id and o.status='CONFIRMED'
    where m.auth_user_id=app.actor_id() and m.status='ACTIVE'
  )
$$;
