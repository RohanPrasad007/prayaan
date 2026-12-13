-- now() has transaction granularity; use an insertion sequence for a stable
-- approval/dispute audit order even when several events share one timestamp.
alter table app.weight_adjustment_events
  add column event_order bigint generated always as identity unique;
create index weight_adjustment_events_order_idx
  on app.weight_adjustment_events(agreement_id,event_order);
