-- Record each normalized image before its Storage upload. A crashed or
-- superseded conversion can then be cleaned without touching published files.
create table app.listing_image_derivatives (
  path text primary key,
  image_id uuid not null,
  lease_id uuid not null,
  created_at timestamptz not null default now(),
  retained_at timestamptz,
  cleaned_at timestamptz,
  cleanup_lease_id uuid,
  cleanup_locked_at timestamptz,
  cleanup_next_at timestamptz not null default now(),
  cleanup_attempts integer not null default 0 check (cleanup_attempts >= 0),
  constraint listing_derivative_cleanup_lease_check
    check ((cleanup_lease_id is null) = (cleanup_locked_at is null)),
  constraint listing_derivative_terminal_check
    check (retained_at is null or cleaned_at is null)
);

create index listing_derivatives_cleanup_due_idx
  on app.listing_image_derivatives(cleanup_next_at,created_at)
  where retained_at is null and cleaned_at is null;

alter table app.listing_image_derivatives enable row level security;
grant select,insert,update on app.listing_image_derivatives to vt_api;
create policy listing_derivatives_seller on app.listing_image_derivatives
  for all to vt_api
  using (exists (
    select 1 from app.listing_images i
    join app.product_lots l on l.id=i.lot_id
    where i.id=listing_image_derivatives.image_id
      and app.actor_member(l.seller_business_id)
  ))
  with check (exists (
    select 1 from app.listing_images i
    join app.product_lots l on l.id=i.lot_id
    where i.id=listing_image_derivatives.image_id
      and app.actor_member(l.seller_business_id)
  ));
