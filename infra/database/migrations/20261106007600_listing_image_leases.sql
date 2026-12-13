-- Signed Storage upload URLs last two hours. Expired pending intents no
-- longer occupy a listing slot, while in-flight conversion can be recovered.
alter table app.listing_images add column expires_at timestamptz;
update app.listing_images set expires_at=created_at+interval '2 hours';
alter table app.listing_images
  alter column expires_at set default (now()+interval '2 hours'),
  alter column expires_at set not null,
  add column processing_started_at timestamptz,
  add column processing_lease_id uuid;

alter table app.listing_images drop constraint listing_images_status_check;
alter table app.listing_images add constraint listing_images_status_check
  check (status in ('PENDING','PROCESSING','READY','REJECTED'));
alter table app.listing_images add constraint listing_images_processing_lease_check
  check (status <> 'PROCESSING' or (processing_started_at is not null and processing_lease_id is not null));
create index listing_images_pending_expiry_idx on app.listing_images(lot_id,expires_at)
  where status='PENDING';
