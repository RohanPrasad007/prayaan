-- One review per completed consignment and ordered pair of participating businesses.
-- API eligibility checks the completed transaction; RLS limits direct runtime access.
create table app.business_reviews (
  id uuid primary key default gen_random_uuid(),
  consignment_id uuid not null references app.consignments(id) on delete restrict,
  reviewer_business_id uuid not null references app.businesses(id) on delete restrict,
  subject_business_id uuid not null references app.businesses(id) on delete restrict,
  overall smallint not null check (overall between 1 and 5),
  communication smallint not null check (communication between 1 and 5),
  timeliness smallint not null check (timeliness between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 2000),
  status text not null default 'PUBLISHED' check (status in ('PENDING','PUBLISHED','HIDDEN')),
  version integer not null default 1 check (version > 0),
  created_by text not null references better_auth."user"(id) on delete restrict,
  moderated_by text references better_auth."user"(id) on delete restrict,
  moderation_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (reviewer_business_id <> subject_business_id),
  unique (consignment_id,reviewer_business_id,subject_business_id)
);
create index business_reviews_subject_idx on app.business_reviews
  (subject_business_id,status,created_at desc,id desc);
create index business_reviews_reviewer_idx on app.business_reviews
  (reviewer_business_id,created_at desc,id desc);

create table app.business_review_revisions (
  review_id uuid not null references app.business_reviews(id) on delete restrict,
  version integer not null check (version > 0),
  overall smallint not null check (overall between 1 and 5),
  communication smallint not null check (communication between 1 and 5),
  timeliness smallint not null check (timeliness between 1 and 5),
  comment text,
  status text not null check (status in ('PENDING','PUBLISHED','HIDDEN')),
  changed_by text not null references better_auth."user"(id) on delete restrict,
  change_reason text not null,
  created_at timestamptz not null default now(),
  primary key (review_id,version)
);

alter table app.business_reviews enable row level security;
alter table app.business_review_revisions enable row level security;
grant select,insert,update on app.business_reviews to vt_api;
grant select,insert on app.business_review_revisions to vt_api;
create policy business_reviews_read on app.business_reviews for select to vt_api
  using (status='PUBLISHED' or app.actor_member(reviewer_business_id)
    or app.actor_member(subject_business_id) or app.platform_role() is not null);
create policy business_reviews_insert on app.business_reviews for insert to vt_api
  with check (app.actor_member(reviewer_business_id) and created_by=app.actor_id());
create policy business_reviews_update on app.business_reviews for update to vt_api
  using (app.actor_member(reviewer_business_id) or app.platform_role() is not null)
  with check (app.actor_member(reviewer_business_id) or app.platform_role() is not null);
create policy business_review_revisions_read on app.business_review_revisions for select to vt_api
  using (exists (select 1 from app.business_reviews r where r.id=review_id and
    (app.actor_member(r.reviewer_business_id) or app.actor_member(r.subject_business_id)
      or app.platform_role() is not null)));
create policy business_review_revisions_insert on app.business_review_revisions for insert to vt_api
  with check (changed_by=app.actor_id() and exists
    (select 1 from app.business_reviews r where r.id=review_id and
      (app.actor_member(r.reviewer_business_id) or app.platform_role() is not null)));
