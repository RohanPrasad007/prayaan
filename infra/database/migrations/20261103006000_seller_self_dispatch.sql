-- Vendor-operated carriage is opt-in and separate from the fleet marketplace.
-- Vehicle and driver details are seller declarations, not official verification.
alter table app.businesses add column self_dispatch_enabled boolean not null default false;
grant update (self_dispatch_enabled) on app.businesses to vt_api;
create policy businesses_self_dispatch_write on app.businesses for update to vt_api
  using (kind='VENDOR' and exists (select 1 from app.business_memberships m
    where m.business_id=businesses.id and m.auth_user_id=app.actor_id()
      and m.role='OWNER' and m.status='ACTIVE'))
  with check (kind='VENDOR' and exists (select 1 from app.business_memberships m
    where m.business_id=businesses.id and m.auth_user_id=app.actor_id()
      and m.role='OWNER' and m.status='ACTIVE'));
create table app.seller_dispatches (
  id uuid primary key default gen_random_uuid(),
  consignment_id uuid not null unique references app.consignments(id),
  order_id uuid not null references app.orders(id),
  seller_business_id uuid not null references app.businesses(id),
  vehicle_registration text not null check (length(vehicle_registration) between 5 and 20),
  driver_name text not null check (length(driver_name) between 2 and 160),
  driver_phone_e164 text not null check (driver_phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  status text not null default 'IN_TRANSIT' check (status in ('IN_TRANSIT','DELIVERY_PENDING_CONFIRMATION','DELIVERED')),
  proof_reference text,
  receiver_name text,
  dispatched_by text not null references better_auth."user"(id),
  dispatched_at timestamptz not null default now(),
  submitted_at timestamptz,
  confirmed_by text references better_auth."user"(id),
  confirmed_at timestamptz
);
create index seller_dispatches_order_idx on app.seller_dispatches(order_id);
alter table app.seller_dispatches enable row level security;
grant select,insert,update on app.seller_dispatches to vt_api;
create policy seller_dispatches_read on app.seller_dispatches for select to vt_api
  using (app.actor_member(seller_business_id) or app.actor_order_buyer(order_id));
create policy seller_dispatches_create on app.seller_dispatches for insert to vt_api
  with check (app.actor_member(seller_business_id) and dispatched_by=app.actor_id()
    and exists (select 1 from app.consignments c where c.id=consignment_id
      and c.order_id=seller_dispatches.order_id and c.seller_business_id=seller_dispatches.seller_business_id));
create policy seller_dispatches_write on app.seller_dispatches for update to vt_api
  using (app.actor_member(seller_business_id) or app.actor_order_buyer(order_id))
  with check (app.actor_member(seller_business_id) or app.actor_order_buyer(order_id));
create policy transport_requests_seller_self_dispatch_read on app.transport_requests for select to vt_api
  using (exists (select 1 from app.consignments c where c.id=consignment_id
    and app.actor_member(c.seller_business_id)));
create policy transport_requests_seller_self_dispatch_cancel on app.transport_requests for update to vt_api
  using (status='OPEN' and exists (select 1 from app.consignments c where c.id=consignment_id
    and app.actor_member(c.seller_business_id)
    and exists (select 1 from app.businesses b where b.id=c.seller_business_id and b.self_dispatch_enabled)))
  with check (status='CANCELLED' and exists (select 1 from app.consignments c where c.id=consignment_id
    and app.actor_member(c.seller_business_id)));
