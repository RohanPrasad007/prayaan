-- The runtime can check its own prior idempotency keys. The HTTP audit-list
-- endpoint still requires PLATFORM_OWNER before issuing a broad read.
create policy platform_audit_actor_replay on app.platform_audit for select to vt_api
  using (actor_user_id=app.actor_id());
