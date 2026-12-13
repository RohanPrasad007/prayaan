-- Keep app schema invisible to authenticated. A tiny public function reads
-- only the signed Better Auth user claim and delegates the membership check.
create function public.vt_realtime_can_read(topic text) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select app.realtime_topic_allowed(
    current_setting('request.jwt.claims',true)::jsonb->>'vt_user_id', $1)
$$;
revoke all on function public.vt_realtime_can_read(text) from public;
grant execute on function public.vt_realtime_can_read(text) to authenticated;

do $$ begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists vt_private_topics_read on realtime.messages';
    execute 'create policy vt_private_topics_read on realtime.messages for select to authenticated
      using (public.vt_realtime_can_read(realtime.topic()))';
  end if;
end $$;
