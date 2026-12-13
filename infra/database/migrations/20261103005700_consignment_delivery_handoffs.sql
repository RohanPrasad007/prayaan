-- A pooled trip can contain buyers who must confirm only their own cargo.
-- Legacy single-buyer handoffs remain trip-scoped (consignment_id is null).
alter table app.delivery_handoff_codes add column consignment_id uuid;
alter table app.delivery_handoff_codes add constraint delivery_handoff_trip_consignment_fk
  foreign key (trip_id,consignment_id) references app.trip_consignments(trip_id,consignment_id);
drop index app.delivery_handoff_one_open_idx;
create unique index delivery_handoff_one_trip_open_idx on app.delivery_handoff_codes(trip_id)
  where consignment_id is null and consumed_at is null and revoked_at is null;
create unique index delivery_handoff_one_consignment_open_idx on app.delivery_handoff_codes(consignment_id)
  where consignment_id is not null and consumed_at is null and revoked_at is null;
create index delivery_handoff_consignment_recent_idx on app.delivery_handoff_codes(consignment_id,created_at desc)
  where consignment_id is not null;

drop policy delivery_handoff_read on app.delivery_handoff_codes;
create policy delivery_handoff_read on app.delivery_handoff_codes for select to vt_api
  using ((consignment_id is null and app.actor_trip_ok(trip_id))
    or (consignment_id is not null and
      (app.actor_consignment_buyer(consignment_id) or app.actor_trip_driver(trip_id))));
drop policy delivery_handoff_create on app.delivery_handoff_codes;
create policy delivery_handoff_create on app.delivery_handoff_codes for insert to vt_api
  with check (issued_by_auth_user_id=app.actor_id() and
    ((consignment_id is null and app.actor_trip_ok(trip_id))
      or (consignment_id is not null and app.actor_consignment_buyer(consignment_id))));
drop policy delivery_handoff_write on app.delivery_handoff_codes;
create policy delivery_handoff_write on app.delivery_handoff_codes for update to vt_api
  using ((consignment_id is null and app.actor_trip_ok(trip_id))
    or (consignment_id is not null and
      (app.actor_consignment_buyer(consignment_id) or app.actor_trip_driver(trip_id))))
  with check ((consignment_id is null and app.actor_trip_ok(trip_id))
    or (consignment_id is not null and
      (app.actor_consignment_buyer(consignment_id) or app.actor_trip_driver(trip_id))));
