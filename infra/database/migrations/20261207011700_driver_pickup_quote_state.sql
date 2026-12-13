-- Replace the restricted projection to distinguish a missing fleet quote from
-- a current quote that the buyer has not accepted. Never expose quote terms or OTP.
drop function app.driver_pickup_readiness(uuid);
create function app.driver_pickup_readiness(p_trip_id uuid)
returns table (
  consignment_id uuid,
  trip_status text,
  assignment_status text,
  driver_duty_status text,
  consignment_status text,
  cargo_ready boolean,
  order_status text,
  freight_accepted boolean,
  quote_state text,
  challenge_state text,
  latest_code_issued_at timestamptz
)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  with current_assignment as (
    select a.trip_id,a.driver_id,a.status,d.duty_status
    from app.driver_assignments a
    join app.drivers d on d.id=a.driver_id
    where a.trip_id=p_trip_id and a.status in ('PENDING_ACK','ACKNOWLEDGED')
      and d.auth_user_id=app.actor_id()
  )
  select c.id,t.status,a.status,a.duty_status,c.status,c.is_cargo_ready,o.status,
    not exists (
      select 1 from app.consignments scope
      where scope.order_id=c.order_id and scope.status<>'CANCELLED'
        and not exists (
          select 1 from app.freight_estimates f
          where f.consignment_id=scope.id and f.source='CARRIER_QUOTE'
            and f.accepted_at is not null and f.superseded_at is null
        )
    ),
    case
      when not exists (
        select 1 from app.consignments scope
        where scope.order_id=c.order_id and scope.status<>'CANCELLED'
          and not exists (
            select 1 from app.freight_estimates f
            where f.consignment_id=scope.id and f.source='CARRIER_QUOTE'
              and f.accepted_at is not null and f.superseded_at is null
          )
      ) then 'ACCEPTED'
      when exists (
        select 1 from app.consignments scope
        where scope.order_id=c.order_id and scope.status<>'CANCELLED'
          and not exists (
            select 1 from app.freight_estimates f
            where f.consignment_id=scope.id and f.source='CARRIER_QUOTE'
              and f.accepted_at is not null and f.superseded_at is null
          )
          and not exists (
            select 1 from app.freight_estimates f
            where f.consignment_id=scope.id and f.source='CARRIER_QUOTE'
              and f.accepted_at is null and f.superseded_at is null
              and f.expires_at>now()
          )
      ) then 'AWAITING_FLEET'
      else 'AWAITING_BUYER'
    end,
    case
      when code.id is null then 'NONE'
      when code.consumed_at is not null and code.verified_by_driver_id=a.driver_id then 'VERIFIED'
      when code.consumed_at is not null then 'VERIFIED_OTHER_DRIVER'
      when code.revoked_at is not null then 'REVOKED'
      when code.attempts>=5 then 'LOCKED'
      when code.expires_at<=now() then 'EXPIRED'
      else 'ACTIVE'
    end,
    code.created_at
  from current_assignment a
  join app.trips t on t.id=a.trip_id
  join app.trip_consignments tc on tc.trip_id=t.id
  join app.consignments c on c.id=tc.consignment_id
  join app.orders o on o.id=c.order_id
  left join lateral (
    select code.id,code.created_at,code.consumed_at,code.verified_by_driver_id,
      code.revoked_at,code.attempts,code.expires_at
    from app.pickup_handoff_codes code
    where code.trip_id=t.id and code.consignment_id=c.id
    order by code.created_at desc,code.id desc limit 1
  ) code on true
  order by c.id;
$$;
revoke all on function app.driver_pickup_readiness(uuid) from public;
grant execute on function app.driver_pickup_readiness(uuid) to vt_api;
