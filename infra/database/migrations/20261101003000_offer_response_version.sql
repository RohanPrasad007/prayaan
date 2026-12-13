-- Link each formal response to the exact terms version shown in the feed.
alter table app.offer_responses add column version_number integer check (version_number > 0);
update app.offer_responses r set version_number = (
  select max(v.version_number) from app.offer_versions v
  where v.offer_id = r.offer_id and v.created_at <= r.created_at
);
alter table app.offer_responses add constraint offer_responses_version_fk
  foreign key (offer_id,version_number) references app.offer_versions(offer_id,version_number);
