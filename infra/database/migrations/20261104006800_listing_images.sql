create table app.listing_images (
  id uuid primary key default gen_random_uuid(),
  lot_id uuid not null references app.product_lots(id),
  original_path text not null unique,
  display_path text unique,
  mime_type text not null check (mime_type in ('image/jpeg','image/png')),
  max_bytes integer not null check (max_bytes between 1 and 6000000),
  width integer,
  height integer,
  status text not null default 'PENDING' check (status in ('PENDING','READY','REJECTED')),
  created_at timestamptz not null default now(),
  verified_at timestamptz
);
create index listing_images_lot_idx on app.listing_images(lot_id,created_at);
alter table app.listing_images enable row level security;
grant select,insert,update on app.listing_images to vt_api;
create policy listing_images_read on app.listing_images for select to vt_api using (
  exists (select 1 from app.product_lots l where l.id=lot_id and
    (app.actor_member(l.seller_business_id) or (l.status='PUBLISHED' and listing_images.status='READY'))));
create policy listing_images_write on app.listing_images for insert to vt_api with check (
  exists (select 1 from app.product_lots l where l.id=lot_id and app.actor_member(l.seller_business_id)));
create policy listing_images_update on app.listing_images for update to vt_api using (
  exists (select 1 from app.product_lots l where l.id=lot_id and app.actor_member(l.seller_business_id)))
  with check (exists (select 1 from app.product_lots l where l.id=lot_id and app.actor_member(l.seller_business_id)));
