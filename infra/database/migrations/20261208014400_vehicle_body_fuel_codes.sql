-- Canonical codes are optional for older vehicles; new clients can submit
-- them without overwriting the legacy free-text body description.
alter table app.vehicles add column body_type_code text
  check (body_type_code in (
    'CLOSED_CONTAINER','OPEN_BODY','HIGH_SIDE','FLATBED','REFRIGERATED',
    'TARPAULIN','TANKER','TIPPER','CAR_CARRIER','LOW_BED','LIVESTOCK',
    'THREE_WHEELER','TWO_WHEELER','HAND_CART','CYCLE_RICKSHAW',
    'CONTAINER','OPEN_TRAILER'
  ));
alter table app.vehicles add column fuel_type text
  check (fuel_type in
    ('DIESEL','CNG','PETROL','ELECTRIC','HYBRID','MANUAL','OTHER'));
