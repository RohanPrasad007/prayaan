-- Unknown historical targets remain binding until an explicit audited review.
alter table app.consignments add column pickup_timing_source text not null default 'LEGACY_UNSPECIFIED'
 check(pickup_timing_source in ('LEGACY_UNSPECIFIED','UNSCHEDULED','LISTING_LEAD_TIME','AGREED_WINDOW'));
alter table app.consignments add constraint consignment_pickup_timing_consistent check(
 (pickup_timing_source='LEGACY_UNSPECIFIED') or
 (pickup_timing_source='UNSCHEDULED' and target_pickup_at is null) or
 (pickup_timing_source in ('LISTING_LEAD_TIME','AGREED_WINDOW') and target_pickup_at is not null)
);
create table app.consignment_pickup_timing_audits (
 id uuid primary key default gen_random_uuid(),
 consignment_id uuid not null references app.consignments(id),
 previous_target timestamptz, previous_source text not null,
 replacement_target timestamptz, replacement_source text not null,
 reason text not null check(length(trim(reason)) between 20 and 1000),
 db_actor text not null default current_user,
 created_at timestamptz not null default now()
);
alter table app.consignment_pickup_timing_audits enable row level security;
revoke all on app.consignment_pickup_timing_audits from public,prayaan_api;
comment on column app.consignments.pickup_timing_source is 'UNSCHEDULED has no invented earliest pickup; declared/unknown targets retain their restriction. Historical changes require a recorded review, never bulk date clearing.';
