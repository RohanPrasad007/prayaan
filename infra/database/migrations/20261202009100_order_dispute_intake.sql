-- Buyer/seller order issues are distinct from driver trip incidents. This
-- records intake and an append-only conversation; it changes no payment state.
create table app.order_disputes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references app.orders(id),
  consignment_id uuid not null references app.consignments(id),
  buyer_business_id uuid not null references app.businesses(id),
  seller_business_id uuid not null references app.businesses(id),
  reported_by_business_id uuid not null references app.businesses(id),
  reported_by_auth_user_id text not null references better_auth."user"(id),
  category text not null check (category in
    ('QUALITY_MISMATCH','WEIGHT_SHORTAGE','TRANSIT_DAMAGE','DELIVERY_DELAY','MISSING_EVIDENCE','OTHER')),
  title text not null check (char_length(btrim(title)) between 3 and 160),
  description text not null check (char_length(btrim(description)) between 10 and 4000),
  desired_outcome text not null check (desired_outcome in
    ('PARTIAL_REFUND','REPLACEMENT','FREIGHT_ADJUSTMENT','INVESTIGATION')),
  status text not null default 'OPEN' check (status in ('OPEN','UNDER_REVIEW','RESOLVED','REJECTED')),
  triage_due_at timestamptz not null default (now() + interval '48 hours'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index order_disputes_order_idx on app.order_disputes (order_id, created_at desc);
create index order_disputes_seller_idx on app.order_disputes (seller_business_id, created_at desc);
create index order_disputes_reporter_idx on app.order_disputes (reported_by_business_id, created_at desc);

alter table app.order_disputes enable row level security;
create policy order_disputes_read on app.order_disputes for select to vt_api
  using (app.actor_member(buyer_business_id) or app.actor_member(seller_business_id));
create policy order_disputes_create on app.order_disputes for insert to vt_api
  with check (reported_by_auth_user_id = app.actor_id()
    and app.actor_member(reported_by_business_id)
    and exists (
      select 1 from app.consignments c join app.orders o on o.id=c.order_id
      where c.id=order_disputes.consignment_id and c.order_id=order_disputes.order_id
        and c.seller_business_id=order_disputes.seller_business_id
        and o.buyer_business_id=order_disputes.buyer_business_id
        and order_disputes.reported_by_business_id in (o.buyer_business_id,c.seller_business_id)
    ));
grant select,insert on app.order_disputes to vt_api;

create table app.order_dispute_updates (
  id uuid primary key default gen_random_uuid(),
  dispute_id uuid not null references app.order_disputes(id),
  author_business_id uuid not null references app.businesses(id),
  author_auth_user_id text not null references better_auth."user"(id),
  message text not null check (char_length(btrim(message)) between 2 and 4000),
  created_at timestamptz not null default now()
);
create index order_dispute_updates_history_idx on app.order_dispute_updates (dispute_id, created_at, id);
alter table app.order_dispute_updates enable row level security;
create policy order_dispute_updates_read on app.order_dispute_updates for select to vt_api
  using (exists (select 1 from app.order_disputes d where d.id=dispute_id));
create policy order_dispute_updates_create on app.order_dispute_updates for insert to vt_api
  with check (author_auth_user_id=app.actor_id() and app.actor_member(author_business_id)
    and exists (select 1 from app.order_disputes d
      where d.id=dispute_id and d.status in ('OPEN','UNDER_REVIEW')
        and author_business_id in (d.buyer_business_id,d.seller_business_id)));
grant select,insert on app.order_dispute_updates to vt_api;
