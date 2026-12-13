-- VT application data stays outside the Supabase Data API's public schema.
create schema if not exists app;
revoke all on schema app from public, anon, authenticated;

create table app.profiles (
  auth_user_id text primary key references better_auth."user"(id) on delete restrict,
  display_name text not null,
  status text not null default 'ACTIVE' check (status in ('ACTIVE','RESTRICTED','DEACTIVATED')),
  created_at timestamptz not null default now()
);

create table app.businesses (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  name text not null,
  kind text not null check (kind in ('VENDOR','FLEET_OWNER')),
  status text not null default 'ACTIVE' check (status in ('PENDING','ACTIVE','SUSPENDED','CLOSED')),
  created_by text not null references better_auth."user"(id) on delete restrict,
  created_at timestamptz not null default now()
);
create table app.business_capabilities (
  business_id uuid not null references app.businesses(id),
  capability text not null check (capability in ('BUYER','SELLER','FLEET_OPERATOR')),
  status text not null default 'ACTIVE' check (status in ('ACTIVE','SUSPENDED')),
  primary key (business_id, capability)
);
create table app.business_memberships (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references app.businesses(id),
  auth_user_id text not null references better_auth."user"(id) on delete restrict,
  role text not null check (role in ('OWNER','MEMBER')),
  status text not null default 'ACTIVE' check (status in ('INVITED','ACTIVE','SUSPENDED','REVOKED')),
  created_at timestamptz not null default now(),
  unique (business_id, auth_user_id)
);
create index business_memberships_user_idx on app.business_memberships (auth_user_id, status);
create table app.onboarding_phones (
  phone_e164 text primary key,
  purpose text not null check (purpose in ('BUSINESS','DRIVER')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table app.drivers (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  owner_business_id uuid not null references app.businesses(id),
  auth_user_id text unique references better_auth."user"(id) on delete restrict,
  full_name text not null,
  phone_e164 text not null unique,
  status text not null default 'PENDING_ACTIVATION' check (status in ('PENDING_ACTIVATION','ACTIVE','SUSPENDED','DEACTIVATED')),
  kyc_status text not null default 'NOT_STARTED' check (kyc_status in ('NOT_STARTED','PENDING','APPROVED','REJECTED','DEMO','MANUAL_REVIEW')),
  created_at timestamptz not null default now()
);
create index drivers_owner_idx on app.drivers (owner_business_id, status);
create table app.driver_activation_codes (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references app.drivers(id),
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0 check (attempts >= 0),
  consumed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index driver_open_code_idx on app.driver_activation_codes (driver_id) where consumed_at is null and revoked_at is null;
create table app.driver_sessions (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references app.drivers(id),
  auth_session_id text not null unique,
  active boolean not null default true,
  issued_at timestamptz not null default now(),
  revoked_at timestamptz
);
create unique index one_driver_session_idx on app.driver_sessions (driver_id) where active and revoked_at is null;

create table app.units (
  code text primary key,
  dimension text not null check (dimension in ('MASS','VOLUME','COUNT')),
  to_base_factor numeric(18,8) not null check (to_base_factor > 0)
);
insert into app.units values ('KG','MASS',1),('TONNE','MASS',1000),('LITRE','VOLUME',1),('PIECE','COUNT',1);
create table app.product_lots (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  seller_business_id uuid not null references app.businesses(id),
  title text not null,
  description text,
  unit_code text not null references app.units(code),
  asking_price_minor bigint not null check (asking_price_minor >= 0),
  available_qty numeric(18,4) not null check (available_qty >= 0),
  minimum_order_qty numeric(18,4) not null check (minimum_order_qty > 0),
  status text not null default 'DRAFT' check (status in ('DRAFT','PUBLISHED','PAUSED','ARCHIVED')),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index product_lots_search_idx on app.product_lots (status, updated_at desc);
create index product_lots_seller_idx on app.product_lots (seller_business_id, status);
create table app.listing_price_versions (
  id uuid primary key default gen_random_uuid(),
  lot_id uuid not null references app.product_lots(id),
  version integer not null,
  price_minor bigint not null check (price_minor >= 0),
  changed_by text not null references better_auth."user"(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (lot_id, version)
);
create table app.price_change_counters (
  seller_business_id uuid not null references app.businesses(id),
  ist_day date not null,
  change_count integer not null default 0 check (change_count between 0 and 2),
  primary key (seller_business_id, ist_day)
);

create table app.orders (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  buyer_business_id uuid not null references app.businesses(id),
  status text not null default 'PLACED' check (status in ('PLACED','CONFIRMED','IN_TRANSIT','DELIVERY_PENDING_CONFIRMATION','DELIVERED','CANCELLED')),
  goods_subtotal_minor bigint not null check (goods_subtotal_minor >= 0),
  freight_total_minor bigint not null default 0 check (freight_total_minor >= 0),
  charges_minor bigint not null default 0 check (charges_minor >= 0),
  total_minor bigint not null check (total_minor = goods_subtotal_minor + freight_total_minor + charges_minor),
  advance_due_minor bigint not null check (advance_due_minor >= 0),
  version integer not null default 1,
  placed_at timestamptz not null default now()
);
create index orders_buyer_idx on app.orders (buyer_business_id, placed_at desc);
create table app.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references app.orders(id),
  seller_business_id uuid not null references app.businesses(id),
  lot_id uuid not null references app.product_lots(id),
  title_snapshot text not null,
  unit_code text not null references app.units(code),
  quantity numeric(18,4) not null check (quantity > 0),
  unit_price_minor bigint not null check (unit_price_minor >= 0),
  line_total_minor bigint not null check (line_total_minor >= 0)
);
create index order_items_seller_idx on app.order_items (seller_business_id, order_id);
create table app.consignments (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  order_id uuid not null references app.orders(id),
  seller_business_id uuid not null references app.businesses(id),
  status text not null default 'PENDING' check (status in ('PENDING','READY','ASSIGNED','IN_TRANSIT','DELIVERY_PENDING_CONFIRMATION','DELIVERED','CANCELLED')),
  origin jsonb not null default '{}'::jsonb,
  destination jsonb not null default '{}'::jsonb,
  weight_kg numeric(14,3),
  volume_m3 numeric(14,4),
  package_equivalent numeric(18,5),
  package_count integer,
  version integer not null default 1,
  created_at timestamptz not null default now()
);
create index consignments_order_idx on app.consignments (order_id);
create table app.rate_cards (
  id uuid primary key default gen_random_uuid(),
  owner_business_id uuid not null references app.businesses(id),
  version integer not null default 1,
  rate_minor_per_km bigint not null check (rate_minor_per_km > 0),
  body_multiplier_bp integer not null default 10000 check (body_multiplier_bp > 0),
  source text not null default 'DEMO' check (source in ('DEMO','CARRIER_QUOTE')),
  effective_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table app.freight_estimates (
  id uuid primary key default gen_random_uuid(),
  consignment_id uuid not null references app.consignments(id),
  rate_card_id uuid not null references app.rate_cards(id),
  distance_m integer not null check (distance_m > 0),
  tolls_minor bigint not null default 0 check (tolls_minor >= 0),
  amount_minor bigint not null check (amount_minor >= 0),
  source text not null check (source in ('DEMO','CARRIER_QUOTE')),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_accepted_estimate_per_consignment on app.freight_estimates (consignment_id) where accepted_at is not null;

create table app.vehicles (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  owner_business_id uuid not null references app.businesses(id),
  registration_number text not null unique,
  body_type text not null,
  payload_kg numeric(14,3) not null check (payload_kg > 0),
  volume_m3 numeric(14,4) not null check (volume_m3 > 0),
  package_capacity numeric(18,5) not null check (package_capacity > 0),
  status text not null default 'AVAILABLE' check (status in ('AVAILABLE','UNAVAILABLE','SUSPENDED')),
  verification_status text not null default 'UNVERIFIED' check (verification_status in ('UNVERIFIED','PENDING','VERIFIED','DEMO','MANUAL_REVIEW')),
  created_at timestamptz not null default now()
);
create index vehicles_owner_idx on app.vehicles (owner_business_id, status);
create table app.transport_requests (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  consignment_id uuid not null unique references app.consignments(id),
  owner_business_id uuid not null references app.businesses(id),
  status text not null default 'OPEN' check (status in ('OPEN','ASSIGNED','CANCELLED')),
  created_at timestamptz not null default now()
);
create table app.trips (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  owner_business_id uuid not null references app.businesses(id),
  planned_vehicle_id uuid references app.vehicles(id),
  status text not null default 'PLANNED' check (status in ('PLANNED','AWAITING_ACK','ACKNOWLEDGED','IN_PROGRESS','DELIVERY_PENDING_CONFIRMATION','DELIVERED','CANCELLED')),
  planned_start_at timestamptz not null,
  planned_end_at timestamptz not null,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  check (planned_end_at > planned_start_at)
);
create table app.trip_consignments (
  trip_id uuid not null references app.trips(id),
  consignment_id uuid not null references app.consignments(id),
  primary key (trip_id, consignment_id)
);
create table app.route_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id),
  sequence integer not null check (sequence >= 0),
  kind text not null check (kind in ('PICKUP','DROP','WAYPOINT')),
  address jsonb not null,
  unique (trip_id, sequence)
);
create table app.route_legs (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id),
  sequence integer not null check (sequence >= 0),
  from_stop_id uuid not null references app.route_stops(id),
  to_stop_id uuid not null references app.route_stops(id),
  distance_m integer check (distance_m >= 0),
  cost_minor bigint check (cost_minor >= 0),
  rate_card_id uuid references app.rate_cards(id),
  source text not null default 'DEMO',
  unique (trip_id, sequence),
  check (from_stop_id <> to_stop_id)
);
create table app.trip_leg_consignments (
  leg_id uuid not null references app.route_legs(id),
  consignment_id uuid not null references app.consignments(id),
  allocated_minor bigint not null check (allocated_minor >= 0),
  primary key (leg_id, consignment_id)
);
create table app.driver_assignments (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id),
  driver_id uuid not null references app.drivers(id),
  vehicle_id uuid not null references app.vehicles(id),
  status text not null default 'PENDING_ACK' check (status in ('PENDING_ACK','ACKNOWLEDGED','REJECTED','CANCELLED','COMPLETED')),
  acknowledgement_due_at timestamptz not null,
  assigned_by text not null references better_auth."user"(id) on delete restrict,
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz
);
create unique index one_active_assignment_per_trip on app.driver_assignments (trip_id) where status in ('PENDING_ACK','ACKNOWLEDGED');
create index assignments_driver_idx on app.driver_assignments (driver_id, status);
create table app.resource_reservations (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references app.driver_assignments(id),
  resource_kind text not null check (resource_kind in ('DRIVER','VEHICLE')),
  resource_id uuid not null,
  during tstzrange not null,
  active boolean not null default true
);
create extension if not exists btree_gist;
alter table app.resource_reservations add constraint no_resource_overlap exclude using gist
  (resource_kind with =, resource_id with =, during with &&) where (active);

create table app.trip_events (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id),
  actor_user_id text not null,
  kind text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table app.load_events (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id),
  consignment_id uuid not null references app.consignments(id),
  driver_id uuid not null references app.drivers(id),
  kind text not null check (kind in ('LOAD','UNLOAD')),
  planned_weight_kg numeric(14,3) not null,
  actual_weight_kg numeric(14,3) not null check (actual_weight_kg >= 0),
  planned_package_count integer not null,
  actual_package_count integer not null check (actual_package_count >= 0),
  status text not null check (status in ('RECORDED','REVIEW_REQUIRED')),
  evidence_id uuid,
  created_at timestamptz not null default now(),
  unique (trip_id,consignment_id,kind)
);
create index load_events_trip_idx on app.load_events (trip_id,kind,status);
create table app.media_assets (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id),
  driver_id uuid not null references app.drivers(id),
  storage_path text not null unique,
  mime_type text not null,
  max_bytes integer not null check (max_bytes > 0),
  status text not null default 'PENDING' check (status in ('PENDING','READY','REJECTED')),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create table app.evidence_records (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id),
  driver_id uuid not null references app.drivers(id),
  kind text not null,
  storage_path text not null,
  media_asset_id uuid not null unique references app.media_assets(id),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table app.load_events add constraint load_event_evidence_fk foreign key (evidence_id) references app.evidence_records(id);
create table app.incidents (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id),
  reported_by text not null,
  category text not null,
  description text not null,
  status text not null default 'OPEN' check (status in ('OPEN','RESPONDED','RESOLVED')),
  created_at timestamptz not null default now()
);

create table app.subscription_plans (
  id text primary key,
  price_minor bigint not null check (price_minor >= 0),
  term_days integer not null check (term_days > 0)
);
insert into app.subscription_plans values ('BUSINESS_MONTHLY_DEMO',89900,30);
create table app.subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references app.businesses(id),
  plan_id text not null references app.subscription_plans(id),
  status text not null check (status in ('ACTIVE_DEMO','EXPIRED','CANCELLED')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  demo boolean not null default true check (demo),
  check (ends_at > starts_at)
);
create index subscriptions_business_idx on app.subscriptions (business_id, status, ends_at);
create table app.subscription_transactions (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references app.subscriptions(id),
  method text not null check (method in ('UPI_SIMULATED','NEFT_SIMULATED','RTGS_SIMULATED')),
  amount_minor bigint not null check (amount_minor >= 0),
  status text not null check (status in ('SUCCEEDED_DEMO','FAILED_DEMO')),
  demo boolean not null default true check (demo),
  created_at timestamptz not null default now()
);
create table app.order_payment_records (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references app.orders(id),
  purpose text not null check (purpose in ('ADVANCE','BALANCE')),
  method text not null check (method in ('UPI_SIMULATED','NEFT_SIMULATED','RTGS_SIMULATED')),
  amount_minor bigint not null check (amount_minor >= 0),
  status text not null default 'CREATED_DEMO' check (status in ('CREATED_DEMO','SUCCEEDED_DEMO','FAILED_DEMO')),
  demo boolean not null default true check (demo),
  created_at timestamptz not null default now()
);
create unique index one_successful_demo_payment_per_purpose on app.order_payment_records (order_id,purpose) where status='SUCCEEDED_DEMO';
create table app.notifications (
  id uuid primary key default gen_random_uuid(),
  auth_user_id text not null references better_auth."user"(id) on delete restrict,
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on app.notifications (auth_user_id, created_at desc);
create table app.outbox_events (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  aggregate_id uuid not null,
  payload jsonb not null default '{}'::jsonb,
  available_at timestamptz not null default now(),
  attempts integer not null default 0,
  last_error text,
  dead_lettered_at timestamptz,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
create index outbox_pending_idx on app.outbox_events (available_at, created_at) where processed_at is null and dead_lettered_at is null;
create table app.idempotency_records (
  actor_user_id text not null,
  operation text not null,
  key text not null,
  request_hash text not null,
  resource_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (actor_user_id, operation, key)
);

-- Tables are intentionally private: only the backend's trusted PostgreSQL connection
-- should receive app schema privileges. Never expose app through PostgREST.
