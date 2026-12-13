-- Better Auth uses its separate owner connection. The ordinary runtime role
-- has no reason to read users, sessions, OTP values or account secrets.
revoke all on schema better_auth from vt_api;
revoke all on all tables in schema better_auth from vt_api;
revoke all on all sequences in schema better_auth from vt_api;
alter default privileges for role postgres in schema better_auth
  revoke all on tables from vt_api;
alter default privileges for role postgres in schema better_auth
  revoke all on sequences from vt_api;
