-- The Realtime bridge is callable only with a signed authenticated token.
-- Supabase's default function privileges had left explicit anon and service
-- role EXECUTE grants after the earlier PUBLIC revoke.
revoke execute on function public.vt_realtime_can_read(text)
  from anon, service_role;

-- Fix the remaining role-mutable search paths. Each function refers only to
-- pg_catalog built-ins and explicitly qualified application objects.
alter function app.actor_id() set search_path = pg_catalog, pg_temp;
alter function app.guard_load_event_resolution() set search_path = pg_catalog, pg_temp;
alter function app.guard_driver_operational_update() set search_path = pg_catalog, pg_temp;
