-- Reassignment history (master plan §7.6): reassignment always creates a new
-- assignment version; the replaced version is preserved with its own terminal
-- status instead of being overwritten.
alter table app.driver_assignments drop constraint driver_assignments_status_check;
alter table app.driver_assignments add constraint driver_assignments_status_check
  check (status in ('PENDING_ACK','ACKNOWLEDGED','REJECTED','CANCELLED','COMPLETED','REPLACED'));
