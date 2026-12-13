-- Retire alternate application identity claims; maintain the same membership
-- predicate, fixed search path and private-topic policy/ACL.
create or replace function public.prayaan_realtime_can_read(topic text) returns boolean
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare claims jsonb;
begin
  claims := nullif(current_setting('request.jwt.claims',true),'')::jsonb;
  return coalesce(app.realtime_topic_allowed(claims->>'prayaan_user_id',topic),false);
end $$;
revoke all on function public.prayaan_realtime_can_read(text) from public;
grant execute on function public.prayaan_realtime_can_read(text) to authenticated;
