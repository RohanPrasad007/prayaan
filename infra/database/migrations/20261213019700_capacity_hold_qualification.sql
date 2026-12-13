-- Preserve old hold history without inventing qualification for legacy rows.
alter table app.vehicle_capacity_holds add column qualification jsonb;
create function app.guard_hold_qualification() returns trigger language plpgsql set search_path=pg_catalog,pg_temp as $$
begin
 if old.qualification is distinct from new.qualification then
  raise exception 'Hold qualification evidence is immutable' using errcode='23514';
 end if;
 return new;
end $$;
create trigger guard_hold_qualification before update on app.vehicle_capacity_holds
 for each row execute function app.guard_hold_qualification();
