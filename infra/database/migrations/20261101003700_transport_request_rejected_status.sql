-- Fleet operations: the carrier decline endpoint moves a request from OPEN to
-- REJECTED (frontend requirements §2.3.B), which the original CHECK forbade.
alter table app.transport_requests drop constraint transport_requests_status_check;
alter table app.transport_requests add constraint transport_requests_status_check
  check (status in ('OPEN', 'ASSIGNED', 'CANCELLED', 'REJECTED'));
