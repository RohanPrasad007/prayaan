alter table app.consignments add column cargo_measurement_source text
  check (cargo_measurement_source in ('PROVISIONAL','SELLER_CONFIRMED'));
update app.consignments set cargo_measurement_source='SELLER_CONFIRMED'
  where is_cargo_ready=true and weight_kg is not null;
