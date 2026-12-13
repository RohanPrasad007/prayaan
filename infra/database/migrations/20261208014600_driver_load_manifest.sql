-- Driver-visible order lines are limited to the seller consignment on a live,
-- acknowledged assignment. Order-side visibility remains unchanged.
drop policy order_items_read on app.order_items;
create policy order_items_read on app.order_items for select to vt_api
  using (
    app.actor_order_side(order_id)
    or exists (
      select 1 from app.consignments c
      join app.trip_consignments tc on tc.consignment_id=c.id
      join app.trips t on t.id=tc.trip_id
      join app.driver_assignments a on a.trip_id=t.id and a.status='ACKNOWLEDGED'
      join app.drivers d on d.id=a.driver_id
      where c.order_id=order_items.order_id
        and c.seller_business_id=order_items.seller_business_id
        and t.status in ('ACKNOWLEDGED','IN_PROGRESS')
        and d.status='ACTIVE' and d.auth_user_id=app.actor_id()
    )
  );

alter table app.load_events add column variance_note text
  check (variance_note is null or char_length(variance_note) between 3 and 1000);

create function app.guard_load_variance_note() returns trigger
language plpgsql as $$
begin
  if current_user='vt_api'
     and new.variance_note is distinct from old.variance_note then
    raise exception 'Driver discrepancy note is immutable' using errcode='23514';
  end if;
  return new;
end $$;
create trigger load_variance_note_immutable before update on app.load_events
  for each row execute function app.guard_load_variance_note();
