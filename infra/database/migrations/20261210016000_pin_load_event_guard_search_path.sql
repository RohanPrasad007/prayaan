-- Migration 157/158 replaced this trigger function and cleared its hardened
-- search_path from migration 90. Restore it for every runtime invocation.
alter function app.guard_load_event_resolution()
  set search_path = pg_catalog, pg_temp;
