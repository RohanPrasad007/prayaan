-- Expo may return the same device token after logout or account switching.
-- Historical revoked bindings remain for delivery audit, while only one
-- active driver/device binding may own a token at a time.
alter table app.driver_push_tokens drop constraint driver_push_tokens_expo_token_key;
create unique index driver_push_tokens_active_token_key
  on app.driver_push_tokens(expo_token) where revoked_at is null;
