-- App schema default privileges grant the runtime role access to new tables.
-- The operator heartbeat is owner-only and needs no API table privileges.
revoke all on app.worker_heartbeat from vt_api;
