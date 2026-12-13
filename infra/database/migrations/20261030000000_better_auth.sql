-- Better Auth 1.7.14 core schema with phone-number plugin fields.
-- Review with `auth check schema` against a live PostgreSQL instance before deployment.
create schema if not exists better_auth;
revoke all on schema better_auth from public, anon, authenticated;

create table better_auth."user" (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  email text not null unique,
  "emailVerified" boolean not null default false,
  image text,
  "phoneNumber" text unique,
  "phoneNumberVerified" boolean default false,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create table better_auth.session (
  id text primary key default gen_random_uuid()::text,
  "userId" text not null references better_auth."user"(id) on delete cascade,
  token text not null unique,
  "expiresAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index better_auth_session_user_idx on better_auth.session ("userId");
create table better_auth.account (
  id text primary key default gen_random_uuid()::text,
  "userId" text not null references better_auth."user"(id) on delete cascade,
  "accountId" text not null,
  "providerId" text not null,
  "accessToken" text,
  "refreshToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  "idToken" text,
  password text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index better_auth_account_user_idx on better_auth.account ("userId");
create table better_auth.verification (
  id text primary key default gen_random_uuid()::text,
  identifier text not null,
  value text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index better_auth_verification_identifier_idx on better_auth.verification (identifier);
