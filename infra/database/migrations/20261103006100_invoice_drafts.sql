-- Immutable seller-authored commercial documents. No final tax issuance.
create table app.order_invoice_drafts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references app.orders(id),
  seller_business_id uuid not null references app.businesses(id),
  kind text not null check (kind in ('PROFORMA','COMMERCIAL')),
  version integer not null check (version>0),
  snapshot jsonb not null,
  created_by text not null references better_auth."user"(id),
  created_at timestamptz not null default now(),
  unique (order_id,seller_business_id,kind,version)
);
create index order_invoice_drafts_order_idx on app.order_invoice_drafts(order_id,seller_business_id,created_at desc);
alter table app.order_invoice_drafts enable row level security;
grant select,insert on app.order_invoice_drafts to vt_api;
create policy invoice_drafts_read on app.order_invoice_drafts for select to vt_api
  using (app.actor_member(seller_business_id) or app.actor_order_buyer(order_id));
create policy invoice_drafts_create on app.order_invoice_drafts for insert to vt_api
  with check (created_by=app.actor_id() and app.actor_member(seller_business_id)
    and exists (select 1 from app.order_items i where i.order_id=order_invoice_drafts.order_id
      and i.seller_business_id=order_invoice_drafts.seller_business_id));
