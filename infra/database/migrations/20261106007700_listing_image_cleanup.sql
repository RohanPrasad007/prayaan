-- Rejected upload intents retain their original path so cleanup can retry
-- safely after the signed upload URL has expired.
alter table app.listing_images
  add column storage_cleaned_at timestamptz,
  add column storage_cleanup_lease_id uuid,
  add column storage_cleanup_locked_at timestamptz,
  add column storage_cleanup_next_at timestamptz not null default now(),
  add column storage_cleanup_attempts integer not null default 0
    check (storage_cleanup_attempts >= 0);

alter table app.listing_images add constraint listing_images_cleanup_lease_check
  check ((storage_cleanup_lease_id is null) = (storage_cleanup_locked_at is null));

create index listing_images_cleanup_due_idx
  on app.listing_images(storage_cleanup_next_at,created_at)
  where status='REJECTED' and storage_cleaned_at is null;
