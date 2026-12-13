-- Auth scope is assigned by the server instance that creates the session.
-- Existing sessions remain legacy until their owners sign in again.
alter table better_auth.session
  add column "appScope" text not null default 'legacy'
    check ("appScope" in ('legacy', 'vendor', 'fleet', 'driver'));

create index better_auth_session_app_scope_idx
  on better_auth.session ("appScope", "userId", "expiresAt");
