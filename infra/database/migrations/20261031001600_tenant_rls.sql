-- Tenant-scoped row-level security for the remaining private tables (plan
-- §6.8.6). Policies derive access from the transaction-local Better Auth
-- actor (app.actor_user_id) set by the API, instead of the baseline policy
-- that allowed every row to the runtime role.
--
-- Helper functions are SECURITY DEFINER (owned by the table owner) so policy
-- predicates can consult other tables without recursive policy evaluation,
-- and so nested role checks resolve in one pass. They take only explicit
-- uuid arguments and are fully schema-qualified.
--
-- Two phone-keyed provisioning tables intentionally keep the baseline policy:
--   * app.driver_activation_codes — the public activation-challenge route
--     runs before any session exists (no actor context) and must read/update
--     a code row by exact phone + code match; API layer enforces the match.
--   * app.onboarding_phones — written by the public challenge, the Better
--     Auth sendOTP hook (no actor context), and provisioning scripts.
-- They contain no tenant rows beyond phone/hash values gated by those flows.

-- auth_user_id columns are text (they hold Better Auth user ids), so the
-- actor accessor stays text to compare directly against them.
create or replace function app.actor_id() returns text
language sql stable as $$
  select nullif(current_setting('app.actor_user_id', true), '')
$$;

create or replace function app.actor_member(business_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (
    select 1 from app.business_memberships m
    where m.business_id = $1 and m.auth_user_id = app.actor_id() and m.status = 'ACTIVE')
$$;

create or replace function app.actor_has_capability(business_id uuid, wanted text) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (
    select 1 from app.business_capabilities c
    where c.business_id = $1 and c.capability = $2 and c.status = 'ACTIVE')
$$;

create or replace function app.actor_order_buyer(order_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.orders o where o.id = $1 and app.actor_member(o.buyer_business_id))
$$;

create or replace function app.actor_order_side(order_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select app.actor_order_buyer($1) or exists (
    select 1 from app.order_items i where i.order_id = $1 and app.actor_member(i.seller_business_id))
$$;

create or replace function app.actor_driver(driver_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.drivers d where d.id = $1 and d.auth_user_id = app.actor_id())
$$;

create or replace function app.actor_pending_claim(driver_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  -- A pending driver may be claimed only while a fresh DRIVER onboarding slot
  -- exists for its phone; the challenge route proves knowledge of the code
  -- before that slot is written, and the API additionally requires the
  -- session phone to match the driver's phone.
  select exists (
    select 1 from app.drivers d
    where d.id = $1 and d.auth_user_id is null and d.status = 'PENDING_ACTIVATION'
      and exists (select 1 from app.onboarding_phones p
        where p.phone_e164 = d.phone_e164 and p.purpose = 'DRIVER' and p.expires_at > now()))
$$;

create or replace function app.actor_trip_owner(trip_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.trips t where t.id = $1 and app.actor_member(t.owner_business_id))
$$;

create or replace function app.actor_trip_driver(trip_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (
    select 1 from app.driver_assignments a
    where a.trip_id = $1 and exists (
      select 1 from app.drivers d where d.id = a.driver_id and d.auth_user_id = app.actor_id()))
$$;

create or replace function app.actor_trip_participant(trip_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (
    select 1 from app.trip_consignments tc
    join app.consignments c on c.id = tc.consignment_id
    join app.orders o on o.id = c.order_id
    where tc.trip_id = $1
      and (app.actor_member(c.seller_business_id) or app.actor_member(o.buyer_business_id)))
$$;

create or replace function app.actor_trip_ok(trip_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select app.actor_trip_owner($1) or app.actor_trip_driver($1) or app.actor_trip_participant($1)
$$;

-- Defined after the trip helpers because it references actor_trip_driver.
create or replace function app.actor_order_updatable(order_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select app.actor_order_side($1) or exists (
    select 1 from app.trip_consignments tc
    join app.consignments c on c.id = tc.consignment_id
    where c.order_id = $1 and app.actor_trip_driver(tc.trip_id))
$$;

create or replace function app.actor_consignment_ok(consignment_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (
    select 1 from app.consignments c
    where c.id = $1 and (
      app.actor_order_buyer(c.order_id)
      or app.actor_member(c.seller_business_id)
      or exists (select 1 from app.trip_consignments tc
          where tc.consignment_id = c.id and app.actor_trip_ok(tc.trip_id))
      or exists (select 1 from app.transport_requests r
          where r.consignment_id = c.id and app.actor_member(r.owner_business_id))))
$$;

create or replace function app.actor_consignment_buyer(consignment_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.consignments c
    where c.id = $1 and app.actor_order_buyer(c.order_id))
$$;

create or replace function app.actor_lot_party(lot_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (
    select 1 from app.product_lots l
    where l.id = $1 and (
      app.actor_member(l.seller_business_id)
      or exists (select 1 from app.order_items i
          where i.lot_id = l.id and app.actor_order_buyer(i.order_id))))
$$;

create or replace function app.actor_stock_ok(lot_id uuid, order_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select app.actor_lot_party($1) or ($2 is not null and app.actor_order_buyer($2))
$$;

create or replace function app.actor_incident_ok(incident_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.incidents i where i.id = $1 and app.actor_trip_ok(i.trip_id))
$$;

create or replace function app.actor_subscription_ok(subscription_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.subscriptions s
    where s.id = $1 and app.actor_member(s.business_id))
$$;

create or replace function app.actor_leg_owner(leg_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.route_legs l where l.id = $1 and app.actor_trip_owner(l.trip_id))
$$;

create or replace function app.actor_leg_ok(leg_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.route_legs l where l.id = $1 and app.actor_trip_ok(l.trip_id))
$$;

create or replace function app.actor_vehicle_reachable(vehicle_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.trips t
    where t.planned_vehicle_id = $1 and app.actor_trip_ok(t.id))
$$;

create or replace function app.actor_reservation_owner(assignment_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.driver_assignments a
    where a.id = $1 and app.actor_trip_owner(a.trip_id))
$$;

create or replace function app.actor_reservation_ok(assignment_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (
    select 1 from app.driver_assignments a
    where a.id = $1 and (app.actor_trip_owner(a.trip_id)
      or app.actor_trip_participant(a.trip_id)
      or app.actor_driver(a.driver_id)))
$$;

-- ---------------------------------------------------------------------------
-- Reference catalogues: read-only shared data.
-- ---------------------------------------------------------------------------
drop policy if exists baseline_api_access on app.units;
drop policy if exists baseline_api_access on app.commodity_categories;
drop policy if exists baseline_api_access on app.commodities;
drop policy if exists baseline_api_access on app.vehicle_categories;
drop policy if exists baseline_api_access on app.vehicle_models;
drop policy if exists baseline_api_access on app.packaging_types;
drop policy if exists baseline_api_access on app.subscription_plans;
create policy units_read on app.units for select to vt_api using (true);
create policy commodity_categories_read on app.commodity_categories for select to vt_api using (true);
create policy commodities_read on app.commodities for select to vt_api using (true);
create policy vehicle_categories_read on app.vehicle_categories for select to vt_api using (true);
create policy vehicle_models_read on app.vehicle_models for select to vt_api using (true);
create policy packaging_types_read on app.packaging_types for select to vt_api using (true);
create policy subscription_plans_read on app.subscription_plans for select to vt_api using (true);

-- ---------------------------------------------------------------------------
-- Catalogue / listings.
-- ---------------------------------------------------------------------------
drop policy if exists baseline_api_access on app.product_lots;
create policy lots_read on app.product_lots for select to vt_api
  using (status = 'PUBLISHED' or app.actor_lot_party(product_lots.id));
create policy lots_create on app.product_lots for insert to vt_api
  with check (app.actor_member(seller_business_id));
create policy lots_write on app.product_lots for update to vt_api
  using (app.actor_lot_party(product_lots.id))
  with check (app.actor_lot_party(product_lots.id));

drop policy if exists baseline_api_access on app.listing_price_versions;
create policy price_versions_read on app.listing_price_versions for select to vt_api
  using (app.actor_lot_party(lot_id));
create policy price_versions_create on app.listing_price_versions for insert to vt_api
  with check (app.actor_lot_party(lot_id));

drop policy if exists baseline_api_access on app.price_change_counters;
create policy price_counters_party on app.price_change_counters for all to vt_api
  using (app.actor_member(seller_business_id))
  with check (app.actor_member(seller_business_id));

drop policy if exists baseline_api_access on app.stock_ledger;
create policy stock_ledger_read on app.stock_ledger for select to vt_api
  using (app.actor_stock_ok(lot_id, order_id));
create policy stock_ledger_create on app.stock_ledger for insert to vt_api
  with check (app.actor_stock_ok(lot_id, order_id));

-- Rate cards are consulted by buyers when costing freight before any fleet
-- relationship exists; creation stays owner-only.
drop policy if exists baseline_api_access on app.rate_cards;
create policy rate_cards_read on app.rate_cards for select to vt_api using (true);
create policy rate_cards_create on app.rate_cards for insert to vt_api
  with check (app.actor_member(owner_business_id));

-- ---------------------------------------------------------------------------
-- Orders, items, payments, freight.
-- ---------------------------------------------------------------------------
drop policy if exists baseline_api_access on app.orders;
create policy orders_read on app.orders for select to vt_api
  using (app.actor_order_side(orders.id));
create policy orders_create on app.orders for insert to vt_api
  with check (app.actor_member(buyer_business_id));
create policy orders_write on app.orders for update to vt_api
  using (app.actor_order_updatable(orders.id))
  with check (app.actor_order_updatable(orders.id));

drop policy if exists baseline_api_access on app.order_items;
create policy order_items_read on app.order_items for select to vt_api
  using (app.actor_order_side(order_id));
create policy order_items_create on app.order_items for insert to vt_api
  with check (app.actor_order_buyer(order_id));

drop policy if exists baseline_api_access on app.order_payment_records;
create policy payment_records_read on app.order_payment_records for select to vt_api
  using (app.actor_order_buyer(order_id));
create policy payment_records_create on app.order_payment_records for insert to vt_api
  with check (app.actor_order_buyer(order_id));

drop policy if exists baseline_api_access on app.order_payment_adjustments;
create policy payment_adjustments_read on app.order_payment_adjustments for select to vt_api
  using (app.actor_order_buyer(order_id));
create policy payment_adjustments_create on app.order_payment_adjustments for insert to vt_api
  with check (app.actor_order_buyer(order_id));

drop policy if exists baseline_api_access on app.freight_estimates;
create policy freight_estimates_read on app.freight_estimates for select to vt_api
  using (app.actor_consignment_buyer(consignment_id));
create policy freight_estimates_create on app.freight_estimates for insert to vt_api
  with check (app.actor_consignment_buyer(consignment_id));
create policy freight_estimates_write on app.freight_estimates for update to vt_api
  using (app.actor_consignment_buyer(consignment_id))
  with check (app.actor_consignment_buyer(consignment_id));

-- ---------------------------------------------------------------------------
-- Consignments and dispatch.
-- ---------------------------------------------------------------------------
drop policy if exists baseline_api_access on app.consignments;
create policy consignments_read on app.consignments for select to vt_api
  using (app.actor_consignment_ok(consignments.id));
create policy consignments_create on app.consignments for insert to vt_api
  with check (app.actor_order_buyer(order_id));
create policy consignments_write on app.consignments for update to vt_api
  using (app.actor_consignment_ok(consignments.id))
  with check (app.actor_consignment_ok(consignments.id));

drop policy if exists baseline_api_access on app.transport_requests;
create policy transport_requests_read on app.transport_requests for select to vt_api
  using (app.actor_member(owner_business_id) or app.actor_consignment_buyer(consignment_id));
create policy transport_requests_create on app.transport_requests for insert to vt_api
  with check (app.actor_consignment_buyer(consignment_id)
    and app.actor_has_capability(owner_business_id, 'FLEET_OPERATOR'));
create policy transport_requests_write on app.transport_requests for update to vt_api
  using (app.actor_member(owner_business_id) or app.actor_consignment_buyer(consignment_id))
  with check (app.actor_member(owner_business_id) or app.actor_consignment_buyer(consignment_id));

drop policy if exists baseline_api_access on app.trips;
create policy trips_read on app.trips for select to vt_api
  using (app.actor_trip_ok(trips.id));
create policy trips_create on app.trips for insert to vt_api
  with check (app.actor_member(owner_business_id));
create policy trips_write on app.trips for update to vt_api
  using (app.actor_trip_ok(trips.id))
  with check (app.actor_trip_ok(trips.id));

drop policy if exists baseline_api_access on app.trip_consignments;
create policy trip_consignments_read on app.trip_consignments for select to vt_api
  using (app.actor_trip_ok(trip_id));
create policy trip_consignments_create on app.trip_consignments for insert to vt_api
  with check (app.actor_trip_owner(trip_id));
create policy trip_consignments_remove on app.trip_consignments for delete to vt_api
  using (app.actor_trip_ok(trip_id));

drop policy if exists baseline_api_access on app.route_stops;
create policy route_stops_read on app.route_stops for select to vt_api
  using (app.actor_trip_ok(trip_id));
create policy route_stops_create on app.route_stops for insert to vt_api
  with check (app.actor_trip_owner(trip_id));

drop policy if exists baseline_api_access on app.route_legs;
create policy route_legs_read on app.route_legs for select to vt_api
  using (app.actor_trip_ok(trip_id));
create policy route_legs_create on app.route_legs for insert to vt_api
  with check (app.actor_trip_owner(trip_id));

drop policy if exists baseline_api_access on app.trip_leg_consignments;
create policy leg_consignments_read on app.trip_leg_consignments for select to vt_api
  using (app.actor_leg_ok(leg_id));
create policy leg_consignments_create on app.trip_leg_consignments for insert to vt_api
  with check (app.actor_leg_owner(leg_id));
create policy leg_consignments_write on app.trip_leg_consignments for update to vt_api
  using (app.actor_leg_ok(leg_id))
  with check (app.actor_leg_ok(leg_id));
create policy leg_consignments_remove on app.trip_leg_consignments for delete to vt_api
  using (app.actor_leg_ok(leg_id));

drop policy if exists baseline_api_access on app.trip_events;
create policy trip_events_read on app.trip_events for select to vt_api
  using (app.actor_trip_ok(trip_id));
create policy trip_events_create on app.trip_events for insert to vt_api
  with check (app.actor_trip_ok(trip_id));

drop policy if exists baseline_api_access on app.driver_assignments;
create policy driver_assignments_read on app.driver_assignments for select to vt_api
  using (app.actor_trip_owner(trip_id) or app.actor_driver(driver_id));
create policy driver_assignments_create on app.driver_assignments for insert to vt_api
  with check (app.actor_trip_owner(trip_id));
create policy driver_assignments_write on app.driver_assignments for update to vt_api
  using (app.actor_trip_owner(trip_id) or app.actor_driver(driver_id) or app.actor_trip_participant(trip_id))
  with check (app.actor_trip_owner(trip_id) or app.actor_driver(driver_id) or app.actor_trip_participant(trip_id));

drop policy if exists baseline_api_access on app.resource_reservations;
create policy resource_reservations_read on app.resource_reservations for select to vt_api
  using (app.actor_reservation_ok(assignment_id));
create policy resource_reservations_create on app.resource_reservations for insert to vt_api
  with check (app.actor_reservation_owner(assignment_id));
create policy resource_reservations_write on app.resource_reservations for update to vt_api
  using (app.actor_reservation_ok(assignment_id))
  with check (app.actor_reservation_ok(assignment_id));

-- ---------------------------------------------------------------------------
-- Fleet resources and driver identity.
-- ---------------------------------------------------------------------------
drop policy if exists baseline_api_access on app.vehicles;
create policy vehicles_read on app.vehicles for select to vt_api
  using (app.actor_member(owner_business_id) or app.actor_vehicle_reachable(vehicles.id));
create policy vehicles_create on app.vehicles for insert to vt_api
  with check (app.actor_member(owner_business_id));
create policy vehicles_write on app.vehicles for update to vt_api
  using (app.actor_member(owner_business_id))
  with check (app.actor_member(owner_business_id));

drop policy if exists baseline_api_access on app.drivers;
create policy drivers_read on app.drivers for select to vt_api
  using (auth_user_id = app.actor_id()
    or app.actor_member(owner_business_id)
    or (auth_user_id is null and status = 'PENDING_ACTIVATION'));
create policy drivers_create on app.drivers for insert to vt_api
  with check (app.actor_member(owner_business_id));
create policy drivers_write on app.drivers for update to vt_api
  using (auth_user_id = app.actor_id()
    or app.actor_member(owner_business_id)
    or app.actor_pending_claim(drivers.id))
  with check (auth_user_id = app.actor_id() or app.actor_member(owner_business_id));

drop policy if exists baseline_api_access on app.driver_sessions;
create policy driver_sessions_read on app.driver_sessions for select to vt_api
  using (app.actor_driver(driver_id));
create policy driver_sessions_create on app.driver_sessions for insert to vt_api
  with check (app.actor_driver(driver_id));
create policy driver_sessions_write on app.driver_sessions for update to vt_api
  using (app.actor_driver(driver_id))
  with check (app.actor_driver(driver_id));

-- ---------------------------------------------------------------------------
-- Trip execution: media, evidence, loads, incidents.
-- ---------------------------------------------------------------------------
drop policy if exists baseline_api_access on app.media_assets;
create policy media_assets_read on app.media_assets for select to vt_api
  using (app.actor_driver(driver_id) or app.actor_trip_owner(trip_id));
create policy media_assets_create on app.media_assets for insert to vt_api
  with check (app.actor_driver(driver_id));
create policy media_assets_write on app.media_assets for update to vt_api
  using (app.actor_driver(driver_id))
  with check (app.actor_driver(driver_id));

drop policy if exists baseline_api_access on app.evidence_records;
create policy evidence_records_read on app.evidence_records for select to vt_api
  using (app.actor_driver(driver_id));
create policy evidence_records_create on app.evidence_records for insert to vt_api
  with check (app.actor_driver(driver_id));

drop policy if exists baseline_api_access on app.load_events;
create policy load_events_read on app.load_events for select to vt_api
  using (app.actor_trip_ok(trip_id));
create policy load_events_create on app.load_events for insert to vt_api
  with check (app.actor_trip_driver(trip_id));
create policy load_events_write on app.load_events for update to vt_api
  using (app.actor_trip_ok(trip_id))
  with check (app.actor_trip_ok(trip_id));

drop policy if exists baseline_api_access on app.incidents;
create policy incidents_read on app.incidents for select to vt_api
  using (app.actor_trip_ok(trip_id));
create policy incidents_create on app.incidents for insert to vt_api
  with check (app.actor_trip_driver(trip_id));
create policy incidents_write on app.incidents for update to vt_api
  using (app.actor_trip_ok(trip_id))
  with check (app.actor_trip_ok(trip_id));

drop policy if exists baseline_api_access on app.incident_updates;
create policy incident_updates_read on app.incident_updates for select to vt_api
  using (app.actor_incident_ok(incident_id));
create policy incident_updates_create on app.incident_updates for insert to vt_api
  with check (app.actor_incident_ok(incident_id));

-- ---------------------------------------------------------------------------
-- Subscriptions, notifications plumbing, outbox.
-- ---------------------------------------------------------------------------
drop policy if exists baseline_api_access on app.subscriptions;
create policy subscriptions_read on app.subscriptions for select to vt_api
  using (app.actor_member(business_id));
create policy subscriptions_create on app.subscriptions for insert to vt_api
  with check (app.actor_member(business_id));
create policy subscriptions_write on app.subscriptions for update to vt_api
  using (app.actor_member(business_id))
  with check (app.actor_member(business_id));

drop policy if exists baseline_api_access on app.subscription_transactions;
create policy subscription_transactions_read on app.subscription_transactions for select to vt_api
  using (app.actor_subscription_ok(subscription_id));
create policy subscription_transactions_create on app.subscription_transactions for insert to vt_api
  with check (app.actor_subscription_ok(subscription_id));

-- Event emission only: the outbox is read and processed exclusively by the
-- worker over the owner connection, which bypasses RLS.
drop policy if exists baseline_api_access on app.outbox_events;
create policy outbox_events_create on app.outbox_events for insert to vt_api
  with check (app.actor_id() is not null);
