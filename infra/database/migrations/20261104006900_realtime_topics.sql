-- Realtime accepts short-lived, server-signed JWTs carrying the Better Auth
-- user ID. Clients may subscribe only; broadcasts are server-originated.
create function app.realtime_topic_allowed(auth_user_id text, topic text) returns boolean
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare resource_id uuid;
begin
  if auth_user_id is null or topic is null or
     topic !~ '^(offer|trip):[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  resource_id := split_part(topic,':',2)::uuid;
  if topic like 'offer:%' then
    return exists (
      select 1 from app.offers o join app.business_memberships m
        on m.business_id in (o.buyer_business_id,o.seller_business_id)
        and m.auth_user_id=$1 and m.status='ACTIVE'
      where o.id=resource_id and o.status<>'DRAFT');
  end if;
  return exists (
    select 1 from app.trips t join app.business_memberships m
      on m.business_id=t.owner_business_id and m.auth_user_id=$1 and m.status='ACTIVE'
    where t.id=resource_id)
    or exists (
      select 1 from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id
      join app.orders o on o.id=c.order_id join app.business_memberships m
        on m.business_id in (c.seller_business_id,o.buyer_business_id)
        and m.auth_user_id=$1 and m.status='ACTIVE'
      where tc.trip_id=resource_id)
    or exists (
      select 1 from app.driver_assignments a join app.drivers d on d.id=a.driver_id
      where a.trip_id=resource_id and d.auth_user_id=$1 and a.status in ('ACKNOWLEDGED','COMPLETED'));
end $$;
revoke all on function app.realtime_topic_allowed(text,text) from public;
-- Supabase Realtime evaluates the policy using the authenticated DB role.
grant execute on function app.realtime_topic_allowed(text,text) to authenticated;

do $$ begin
  if to_regclass('realtime.messages') is not null then
    execute 'create policy vt_private_topics_read on realtime.messages for select to authenticated
      using (app.realtime_topic_allowed(current_setting(''request.jwt.claims'',true)::jsonb->>''vt_user_id'', realtime.topic()))';
  end if;
end $$;
