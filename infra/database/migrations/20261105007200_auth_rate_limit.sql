-- Better Auth's serverless-safe rate-limit store. The auth owner connection
-- alone may read or write it; business API roles cannot access this schema.
create table better_auth."rateLimit" (
  id text primary key default gen_random_uuid()::text,
  key text not null unique,
  count integer not null check (count >= 0),
  "lastRequest" bigint not null
);
create index better_auth_rate_limit_last_request_idx on better_auth."rateLimit" ("lastRequest");
revoke all on better_auth."rateLimit" from public,anon,authenticated,vt_api,service_role;
