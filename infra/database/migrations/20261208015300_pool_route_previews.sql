-- Cached route evidence, never a cargo/vehicle reservation. Freshness is bounded
-- by the referenced GPS fix and exact trip/cargo/quote versions at claim time.
create table app.pool_route_previews (
 id uuid primary key default gen_random_uuid(),
 fleet_business_id uuid not null references app.businesses(id),
 trip_id uuid not null references app.trips(id),
 transport_request_id uuid not null references app.transport_requests(id),
 actor_user_id text not null references better_auth."user"(id),
 snapshot jsonb not null,
 plan jsonb not null,
 created_at timestamptz not null default now()
);
create index pool_previews_created_idx on app.pool_route_previews(created_at);
alter table app.pool_route_previews enable row level security;
grant select,insert,delete on app.pool_route_previews to vt_api;
create policy pool_previews_read on app.pool_route_previews for select to vt_api
 using(actor_user_id=app.actor_id() and app.actor_member(fleet_business_id));
create policy pool_previews_create on app.pool_route_previews for insert to vt_api
 with check(actor_user_id=app.actor_id() and app.actor_trip_owner(trip_id)
   and app.actor_member(fleet_business_id) and app.actor_has_capability(fleet_business_id,'FLEET_OPERATOR')
   and exists(select 1 from app.trips t where t.id=trip_id and t.owner_business_id=fleet_business_id));
create policy pool_previews_remove on app.pool_route_previews for delete to vt_api
 using(actor_user_id=app.actor_id());
