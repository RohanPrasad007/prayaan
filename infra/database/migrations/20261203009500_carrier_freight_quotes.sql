-- A buyer explicitly invites a fleet to quote each unpaid consignment.
create table app.freight_quote_invitations (
  id uuid primary key default gen_random_uuid(),
  consignment_id uuid not null references app.consignments(id),
  buyer_business_id uuid not null references app.businesses(id),
  fleet_business_id uuid not null references app.businesses(id),
  created_by_auth_user_id text not null references better_auth."user"(id),
  created_at timestamptz not null default now(),
  unique (consignment_id, fleet_business_id)
);
create index freight_quote_invitations_fleet_idx on app.freight_quote_invitations (fleet_business_id, created_at desc);
alter table app.freight_quote_invitations enable row level security;
create policy freight_quote_invitations_read on app.freight_quote_invitations for select to vt_api
  using (app.actor_member(buyer_business_id) or app.actor_member(fleet_business_id));
create policy freight_quote_invitations_create on app.freight_quote_invitations for insert to vt_api
  with check (app.actor_member(buyer_business_id) and created_by_auth_user_id=app.actor_id()
    and app.actor_consignment_buyer(consignment_id));
create policy orders_invited_fleet_read on app.orders for select to vt_api
  using (exists (select 1 from app.consignments c
    join app.freight_quote_invitations i on i.consignment_id=c.id
    where c.order_id=orders.id and app.actor_member(i.fleet_business_id)));

-- An agreed carrier price is a fixed amount. It does not need a fabricated
-- distance or a buyer-selected rate card.
alter table app.freight_estimates alter column rate_card_id drop not null;
alter table app.freight_estimates alter column distance_m drop not null;
alter table app.freight_estimates add column carrier_business_id uuid references app.businesses(id);
alter table app.freight_estimates add column quote_terms text;
alter table app.freight_estimates add column expires_at timestamptz;
alter table app.freight_estimates add constraint carrier_quote_fields_check
  check (source <> 'CARRIER_QUOTE' or
    (carrier_business_id is not null and quote_terms is not null and expires_at is not null));
alter table app.freight_estimates drop constraint freight_superseded_accepted_check;
alter table app.freight_estimates add constraint freight_superseded_accepted_check
  check (superseded_at is null or accepted_at is not null or source='CARRIER_QUOTE');

create policy freight_estimates_carrier_read on app.freight_estimates for select to vt_api
  using (app.actor_member(carrier_business_id));
create policy freight_estimates_carrier_create on app.freight_estimates for insert to vt_api
  with check (source='CARRIER_QUOTE' and accepted_at is null and superseded_at is null
    and app.actor_member(carrier_business_id)
    and exists (select 1 from app.freight_quote_invitations i
      where i.consignment_id=freight_estimates.consignment_id
        and i.fleet_business_id=freight_estimates.carrier_business_id));
create policy freight_estimates_carrier_write on app.freight_estimates for update to vt_api
  using (source='CARRIER_QUOTE' and app.actor_member(carrier_business_id))
  with check (source='CARRIER_QUOTE' and app.actor_member(carrier_business_id));

-- Invitation grants the chosen fleet access only to the consignment needed
-- to prepare its quote. No general prepayment fleet discovery is opened.
create or replace function app.actor_consignment_ok(consignment_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select exists (
    select 1 from app.consignments c where c.id=$1 and (
      app.actor_order_buyer(c.order_id)
      or app.actor_member(c.seller_business_id)
      or exists (select 1 from app.trip_consignments tc
        where tc.consignment_id=c.id and app.actor_trip_ok(tc.trip_id))
      or exists (select 1 from app.transport_requests r where r.consignment_id=c.id
        and app.actor_member(r.owner_business_id))
      or exists (select 1 from app.transport_requests r where r.consignment_id=c.id
        and r.owner_business_id is null and r.status='OPEN'
        and app.actor_pool_request_eligible(c.id))
      or exists (select 1 from app.freight_quote_invitations i where i.consignment_id=c.id
        and app.actor_member(i.fleet_business_id))
    ))
$$;
revoke all on function app.actor_consignment_ok(uuid) from public;
grant execute on function app.actor_consignment_ok(uuid) to vt_api;
