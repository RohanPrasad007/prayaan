-- Fleet operations: the availability endpoint exposes
-- AVAILABLE | UNAVAILABLE | MAINTENANCE (frontend requirements §2.1.C),
-- but the original CHECK only allowed AVAILABLE | UNAVAILABLE | SUSPENDED.
-- SUSPENDED stays reserved for archived/withdrawn vehicles.
alter table app.vehicles drop constraint vehicles_status_check;
alter table app.vehicles add constraint vehicles_status_check
  check (status in ('AVAILABLE', 'UNAVAILABLE', 'SUSPENDED', 'MAINTENANCE'));
