-- Preserve the seller-confirmed RFQ pickup gate without changing listing or booked snapshots.
alter table app.rfq_bids add column origin_location jsonb;
alter table app.rfq_bids add constraint rfq_bid_origin_object
  check (origin_location is null or jsonb_typeof(origin_location)='object');
