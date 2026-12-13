-- A resolved loading shortage may leave an order line with zero units on the
-- truck. The subsequent unload event uses the accepted loaded quantity as its
-- baseline, so zero must be a valid planned unload quantity.
alter table app.load_event_items
  drop constraint load_event_items_planned_quantity_check;
alter table app.load_event_items
  add constraint load_event_items_planned_quantity_check
  check (planned_quantity >= 0) not valid;
alter table app.load_event_items
  validate constraint load_event_items_planned_quantity_check;
