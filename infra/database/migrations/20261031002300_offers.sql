-- Offer / counteroffer domain (master plan §9.1 /offers, §10.2).
-- A seller makes an offer on a published product lot; a buyer can accept,
-- counteroffer, or reject. Each counteroffer creates a new version; only the
-- latest version is open to action. Accepted terms can be converted into an
-- order through the explicit order command (stock rechecked at that point).

create table app.offers (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  lot_id uuid not null references app.product_lots(id),
  seller_business_id uuid not null references app.businesses(id),
  buyer_business_id uuid not null references app.businesses(id),
  proposed_by_business_id uuid not null references app.businesses(id),
  accepted_version_id uuid,
  status text not null default 'DRAFT'
    check (status in ('DRAFT','OPEN','COUNTERED','ACCEPTED','REJECTED','WITHDRAWN','EXPIRED')),
  valid_until timestamptz not null,
  total_minor bigint not null check (total_minor >= 0),
  currency char(3) not null default 'INR' check (currency='INR'),
  version integer not null default 1 check (version > 0),
  created_by_auth_user_id text not null references better_auth."user"(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index offers_lot_idx on app.offers (lot_id, created_at desc);
create index offers_buyer_idx on app.offers (buyer_business_id, created_at desc);
create index offers_seller_idx on app.offers (seller_business_id, created_at desc);
create index offers_open_idx on app.offers (valid_until, created_at desc) where status='OPEN';

create table app.offer_items (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references app.offers(id) on delete cascade,
  lot_id uuid not null references app.product_lots(id),
  quantity numeric(18,4) not null check (quantity > 0),
  unit_price_minor bigint not null check (unit_price_minor >= 0),
  line_total_minor bigint not null check (line_total_minor >= 0),
  created_at timestamptz not null default now(),
  unique (offer_id, lot_id)
);
create index offer_items_offer_idx on app.offer_items (offer_id);

create table app.offer_versions (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references app.offers(id) on delete cascade,
  version_number integer not null check (version_number > 0),
  proposed_by_business_id uuid not null references app.businesses(id),
  terms_snapshot jsonb not null default '{}'::jsonb,
  accepted_by_auth_user_id text references better_auth."user"(id),
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (offer_id, version_number),
  unique (offer_id,id)
);
create index offer_versions_offer_idx on app.offer_versions (offer_id, version_number desc);
alter table app.offers add constraint offers_accepted_version_fk
  foreign key (id,accepted_version_id) references app.offer_versions(offer_id,id);

create table app.offer_responses (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references app.offers(id) on delete cascade,
  responder_business_id uuid not null references app.businesses(id),
  responder_auth_user_id text not null references better_auth."user"(id),
  response_type text not null check (response_type in ('ACCEPT','COUNTEROFFER','REJECT')),
  message text,
  created_at timestamptz not null default now()
);
create index offer_responses_offer_idx on app.offer_responses (offer_id, created_at desc);

-- Negotiation terms are private to the two named businesses.
create or replace function app.actor_offer_party(target_offer_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (
    select 1 from app.offers o where o.id=$1
      and (app.actor_member(o.seller_business_id) or app.actor_member(o.buyer_business_id))
  )
$$;
create or replace function app.actor_offer_visible(target_offer_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select app.actor_offer_party($1)
$$;

alter table app.offers enable row level security;
alter table app.offer_items enable row level security;
alter table app.offer_versions enable row level security;
alter table app.offer_responses enable row level security;

create policy offers_read on app.offers for select to vt_api
  using (app.actor_member(seller_business_id) or app.actor_member(buyer_business_id));
create policy offers_create on app.offers for insert to vt_api
  with check (created_by_auth_user_id=app.actor_id()
    and app.actor_member(seller_business_id)
    and app.actor_has_capability(seller_business_id,'SELLER')
    and seller_business_id<>buyer_business_id
    and proposed_by_business_id=seller_business_id
    and exists (select 1 from app.businesses b join app.business_capabilities c on c.business_id=b.id
      where b.id=buyer_business_id and b.status='ACTIVE' and c.capability='BUYER' and c.status='ACTIVE')
    and exists (select 1 from app.product_lots l where l.id=lot_id and l.seller_business_id=seller_business_id and l.status='PUBLISHED')
    and status='DRAFT' and version=1 and accepted_version_id is null);
create policy offers_write on app.offers for update to vt_api
  using (app.actor_member(seller_business_id) or app.actor_member(buyer_business_id))
  with check (app.actor_member(seller_business_id) or app.actor_member(buyer_business_id));

create policy offer_items_read on app.offer_items for select to vt_api
  using (app.actor_offer_visible(offer_id));
create policy offer_items_create on app.offer_items for insert to vt_api
  with check (exists (
    select 1 from app.offers o where o.id=offer_id and o.lot_id=offer_items.lot_id
      and o.status in ('DRAFT','COUNTERED') and app.actor_offer_party(o.id)));
create policy offer_items_remove on app.offer_items for delete to vt_api
  using (exists (select 1 from app.offers o where o.id=offer_id and o.status='COUNTERED'
    and app.actor_offer_party(o.id)));

create policy offer_versions_read on app.offer_versions for select to vt_api
  using (app.actor_offer_visible(offer_id));
create policy offer_versions_create on app.offer_versions for insert to vt_api
  with check (app.actor_offer_party(offer_id)
    and exists (select 1 from app.offers o where o.id=offer_id and o.version=version_number
      and o.proposed_by_business_id=proposed_by_business_id));

create policy offer_responses_read on app.offer_responses for select to vt_api
  using (app.actor_offer_visible(offer_id));
create policy offer_responses_create on app.offer_responses for insert to vt_api
  with check (responder_auth_user_id=app.actor_id()
    and exists (
      select 1 from app.offers o where o.id=offer_id
        and responder_business_id in (o.seller_business_id,o.buyer_business_id)
        and app.actor_member(responder_business_id)
    ));

grant execute on function app.actor_offer_party(uuid),app.actor_offer_visible(uuid) to vt_api;

-- Migration 010's default privileges grant runtime DML on new app tables.
-- These policies constrain it; no direct Data API grants are made.
