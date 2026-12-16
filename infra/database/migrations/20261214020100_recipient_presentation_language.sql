-- Public recipient presentation only. Existing profile actor RLS and grants
-- continue to apply; this does not create cross-account/business access.
alter table app.profiles
  add column preferred_language text not null default 'en'
  constraint profiles_preferred_language_check check (preferred_language in ('en','hi','kn'));
comment on column app.profiles.preferred_language is
  'Recipient email language selected by this account; existing accounts default to English. Never an authorization/session/business selector.';
