-- Buyer RFQs and seller bids. An award is a recorded negotiation outcome;
-- order creation and stock reservation remain separate explicit commands.
create table app.rfqs (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  buyer_business_id uuid not null references app.businesses(id),
  created_by_auth_user_id text not null references better_auth."user"(id),
  status text not null default 'DRAFT' check (status in ('DRAFT','OPEN','CLOSED','AWARDED','CANCELLED')),
  response_due_at timestamptz not null,
  published_at timestamptz,
  awarded_bid_id uuid,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index rfqs_open_idx on app.rfqs (response_due_at,created_at desc) where status='OPEN';
create index rfqs_buyer_idx on app.rfqs (buyer_business_id,created_at desc);

create table app.rfq_items (
  id uuid primary key default gen_random_uuid(),
  rfq_id uuid not null references app.rfqs(id),
  title text not null,
  commodity_id uuid references app.commodities(id),
  quantity numeric(18,4) not null check (quantity > 0),
  unit_code text not null references app.units(code),
  specifications jsonb not null default '{}'::jsonb check (jsonb_typeof(specifications)='object'),
  created_at timestamptz not null default now(),
  unique (rfq_id,id)
);
create index rfq_items_rfq_idx on app.rfq_items (rfq_id);

create table app.rfq_bids (
  id uuid primary key default gen_random_uuid(),
  rfq_id uuid not null references app.rfqs(id),
  seller_business_id uuid not null references app.businesses(id),
  submitted_by_auth_user_id text not null references better_auth."user"(id),
  status text not null default 'SUBMITTED' check (status in ('SUBMITTED','WITHDRAWN','ACCEPTED','REJECTED')),
  valid_until timestamptz not null,
  total_minor bigint not null check (total_minor >= 0),
  currency char(3) not null default 'INR' check (currency='INR'),
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (rfq_id,seller_business_id),
  unique (rfq_id,id)
);
create index rfq_bids_seller_idx on app.rfq_bids (seller_business_id,created_at desc);
alter table app.rfqs add constraint rfqs_awarded_bid_fk
  foreign key (id,awarded_bid_id) references app.rfq_bids(rfq_id,id);

create table app.rfq_bid_items (
  id uuid primary key default gen_random_uuid(),
  rfq_id uuid not null,
  bid_id uuid not null,
  rfq_item_id uuid not null,
  quantity numeric(18,4) not null check (quantity > 0),
  unit_price_minor bigint not null check (unit_price_minor >= 0),
  line_total_minor bigint not null check (line_total_minor >= 0),
  created_at timestamptz not null default now(),
  foreign key (rfq_id,bid_id) references app.rfq_bids(rfq_id,id),
  foreign key (rfq_id,rfq_item_id) references app.rfq_items(rfq_id,id),
  unique (bid_id,rfq_item_id)
);
create index rfq_bid_items_bid_idx on app.rfq_bid_items (bid_id);

create or replace function app.actor_rfq_buyer(target_rfq_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.rfqs r where r.id=$1 and app.actor_member(r.buyer_business_id))
$$;
create or replace function app.actor_rfq_seller(target_rfq_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.rfq_bids b where b.rfq_id=$1 and app.actor_member(b.seller_business_id))
$$;
create or replace function app.actor_rfq_visible(target_rfq_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.rfqs r where r.id=$1 and
    (app.actor_member(r.buyer_business_id)
     or (r.status='OPEN' and r.response_due_at>now() and exists (
       select 1 from app.business_memberships m join app.business_capabilities c
         on c.business_id=m.business_id and c.capability='SELLER' and c.status='ACTIVE'
       where m.auth_user_id=app.actor_id() and m.status='ACTIVE'))
     or app.actor_rfq_seller(r.id)))
$$;
create or replace function app.actor_rfq_bid_visible(target_bid_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from app.rfq_bids b where b.id=$1 and
    (app.actor_member(b.seller_business_id) or app.actor_rfq_buyer(b.rfq_id)))
$$;

alter table app.rfqs enable row level security;
alter table app.rfq_items enable row level security;
alter table app.rfq_bids enable row level security;
alter table app.rfq_bid_items enable row level security;

create policy rfqs_read on app.rfqs for select to vt_api using (
  app.actor_member(buyer_business_id) or app.actor_rfq_seller(rfqs.id)
  or (status='OPEN' and response_due_at>now() and exists (
    select 1 from app.business_memberships m join app.business_capabilities c
      on c.business_id=m.business_id and c.capability='SELLER' and c.status='ACTIVE'
    where m.auth_user_id=app.actor_id() and m.status='ACTIVE')));
create policy rfqs_create on app.rfqs for insert to vt_api
  with check (created_by_auth_user_id=app.actor_id() and app.actor_member(buyer_business_id)
    and app.actor_has_capability(buyer_business_id,'BUYER'));
create policy rfqs_write on app.rfqs for update to vt_api
  using (app.actor_member(buyer_business_id)) with check (app.actor_member(buyer_business_id));

create policy rfq_items_read on app.rfq_items for select to vt_api
  using (app.actor_rfq_visible(rfq_id));
create policy rfq_items_create on app.rfq_items for insert to vt_api
  with check (app.actor_rfq_buyer(rfq_id));

create policy rfq_bids_read on app.rfq_bids for select to vt_api
  using (app.actor_member(seller_business_id) or app.actor_rfq_buyer(rfq_id));
create policy rfq_bids_create on app.rfq_bids for insert to vt_api
  with check (submitted_by_auth_user_id=app.actor_id()
    and app.actor_member(seller_business_id)
    and app.actor_has_capability(seller_business_id,'SELLER')
    and exists (select 1 from app.rfqs r where r.id=rfq_id and r.status='OPEN'
      and r.response_due_at>now() and r.buyer_business_id<>seller_business_id));
create policy rfq_bids_write on app.rfq_bids for update to vt_api
  using (app.actor_member(seller_business_id) or app.actor_rfq_buyer(rfq_id))
  with check (app.actor_member(seller_business_id) or app.actor_rfq_buyer(rfq_id));

create policy rfq_bid_items_read on app.rfq_bid_items for select to vt_api
  using (app.actor_rfq_bid_visible(bid_id));
create policy rfq_bid_items_create on app.rfq_bid_items for insert to vt_api
  with check (exists (select 1 from app.rfq_bids b where b.id=bid_id and b.rfq_id=rfq_bid_items.rfq_id
    and app.actor_member(b.seller_business_id)));

-- Migration 010's default privileges grant runtime DML on new app tables.
-- These policies constrain it; no direct Data API grants are made.
grant execute on function app.actor_rfq_buyer(uuid),app.actor_rfq_seller(uuid),
  app.actor_rfq_visible(uuid),app.actor_rfq_bid_visible(uuid) to vt_api;
