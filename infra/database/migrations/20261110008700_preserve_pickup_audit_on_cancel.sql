-- A buyer may cancel a predeparture consignment after the seller issued a
-- pickup code. Keep the code audit while allowing trip membership to be removed.
alter table app.pickup_handoff_codes
  drop constraint pickup_handoff_codes_trip_id_consignment_id_fkey,
  add constraint pickup_handoff_trip_fk foreign key (trip_id) references app.trips(id),
  add constraint pickup_handoff_consignment_fk foreign key (consignment_id) references app.consignments(id);
