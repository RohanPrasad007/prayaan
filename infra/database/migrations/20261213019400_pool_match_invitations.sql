-- Worker qualifications are advisory, never capacity holds or assignments.
create table app.pool_match_attempts (
 transport_request_id uuid not null references app.transport_requests(id) on delete cascade,
 trip_id uuid not null references app.trips(id) on delete cascade,
 fleet_business_id uuid not null references app.businesses(id),
 lease_token uuid not null,
 next_attempt_at timestamptz not null,
 checked_at timestamptz,
 outcome text not null default 'CHECKING',
 primary key(transport_request_id,trip_id)
);
create index pool_match_attempt_due_idx on app.pool_match_attempts(next_attempt_at);
alter table app.pool_match_attempts enable row level security;
grant select on app.pool_match_attempts to prayaan_api;
create policy pool_match_attempt_read on app.pool_match_attempts for select to prayaan_api
 using(app.actor_member(fleet_business_id) and app.actor_has_capability(fleet_business_id,'FLEET_OPERATOR'));

create table app.pool_match_invitations (
 id uuid primary key default gen_random_uuid(),
 transport_request_id uuid not null references app.transport_requests(id) on delete cascade,
 trip_id uuid not null references app.trips(id) on delete cascade,
 fleet_business_id uuid not null references app.businesses(id),
 vehicle_id uuid not null references app.vehicles(id),
 position_id uuid not null references app.driver_location_pings(id) on delete cascade,
 trip_version integer not null,
 cargo_version integer not null,
 freight_estimate_id uuid not null references app.freight_estimates(id),
 fingerprint text not null,
 extra_distance_m bigint not null check(extra_distance_m>=0),
 extra_duration_seconds bigint not null check(extra_duration_seconds>=0),
 approach_distance_m bigint not null check(approach_distance_m>=0),
 remaining_weight_kg numeric not null check(remaining_weight_kg>=0),
 remaining_volume_m3 numeric not null check(remaining_volume_m3>=0),
 qualified_at timestamptz not null default now(),
 expires_at timestamptz not null,
 unique(transport_request_id,trip_id),
 check(expires_at>qualified_at)
);
create index pool_match_inbox_idx on app.pool_match_invitations(fleet_business_id,expires_at);
alter table app.pool_match_invitations enable row level security;
grant select,insert,update on app.pool_match_invitations to prayaan_api;
create policy pool_match_invite_read on app.pool_match_invitations for select to prayaan_api
 using(app.actor_member(fleet_business_id) and app.actor_has_capability(fleet_business_id,'FLEET_OPERATOR'));
create policy pool_match_invite_write on app.pool_match_invitations for all to prayaan_api
 using(app.actor_member(fleet_business_id) and app.actor_has_capability(fleet_business_id,'FLEET_OPERATOR') and app.actor_trip_owner(trip_id))
 with check(app.actor_member(fleet_business_id) and app.actor_has_capability(fleet_business_id,'FLEET_OPERATOR')
  and exists(select 1 from app.trips t where t.id=trip_id and t.owner_business_id=fleet_business_id)
  and exists(select 1 from app.vehicles v where v.id=vehicle_id and v.owner_business_id=fleet_business_id));
