-- These measurement helpers were introduced or replaced without an explicit
-- search_path. Keep their lookups independent of the caller's role setting.
alter function app.actor_can_correct_unload(uuid, uuid, uuid)
  set search_path = pg_catalog, pg_temp;
alter function app.guard_load_variance_note()
  set search_path = pg_catalog, pg_temp;
