-- Product feedback is independent of trip incidents and existing Driver support.
create table app.feedback (
  id uuid primary key default gen_random_uuid(),
  auth_user_id text not null references better_auth."user"(id),
  reporter_name text not null,
  business_id uuid references app.businesses(id),
  source text not null check (source in ('vendor','fleet','driver')),
  client_request_id uuid not null,
  request_hash text not null,
  category text not null check (category in ('BUG','SUGGESTION','GENERAL')),
  subject text not null check (char_length(btrim(subject)) between 5 and 160),
  description text not null check (char_length(btrim(description)) between 10 and 4000),
  context_path text not null default '' check(char_length(context_path)<=200),
  reference text not null default '' check(char_length(reference)<=160),
  status text not null default 'NEW' check (status in ('NEW','IN_PROGRESS','AWAITING_RESPONSE','RESOLVED')),
  assigned_to text references better_auth."user"(id),
  version integer not null default 1 check(version>0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(auth_user_id,client_request_id)
);
create index feedback_owner on app.feedback(auth_user_id,source,business_id,created_at desc,id desc);
create index feedback_inbox on app.feedback(status,created_at desc,id desc);
create table app.feedback_events (
  id uuid primary key default gen_random_uuid(),
  feedback_id uuid not null references app.feedback(id),
  actor_user_id text not null references better_auth."user"(id),
  client_request_id uuid not null,
  request_hash text not null,
  body text not null default '',
  internal boolean not null default false,
  author_kind text not null check(author_kind in ('USER','ADMIN')),
  status text not null check(status in ('NEW','IN_PROGRESS','AWAITING_RESPONSE','RESOLVED')),
  created_at timestamptz not null default now(),
  unique(actor_user_id,client_request_id)
);
create index feedback_events_thread on app.feedback_events(feedback_id,created_at,id);
alter table app.feedback enable row level security;
alter table app.feedback_events enable row level security;
-- Use only roles present on this installation; canonical VT uses prayaan_api.
do $feedback_roles$
declare runtime_roles text;
begin
  select string_agg(quote_ident(rolname),',' order by rolname) into runtime_roles
  from pg_roles where rolname in ('prayaan_api','vt_api');
  if runtime_roles is null then raise exception 'Restricted VT runtime role missing'; end if;
  execute format($policy$create policy feedback_read on app.feedback for select to %s using
  (auth_user_id=app.actor_id() or app.platform_role() is not null)$policy$,runtime_roles);
  execute format($policy$create policy feedback_create on app.feedback for insert to %s with check
  (auth_user_id=app.actor_id() and (
    (source='driver' and business_id is null and exists
      (select 1 from app.drivers d where d.auth_user_id=app.actor_id() and d.status='ACTIVE'))
    or (source in ('vendor','fleet') and exists
      (select 1 from app.businesses b join app.business_memberships m on m.business_id=b.id
       where b.id=feedback.business_id and m.auth_user_id=app.actor_id() and m.status='ACTIVE' and b.status='ACTIVE'
       and b.kind=case feedback.source when 'vendor' then 'VENDOR' else 'FLEET_OWNER' end))))$policy$,runtime_roles);
  execute format($policy$create policy feedback_update on app.feedback for update to %s using
  (auth_user_id=app.actor_id() or app.platform_role() is not null) with check
  (auth_user_id=app.actor_id() or app.platform_role() is not null)$policy$,runtime_roles);
  execute format($policy$create policy feedback_events_read on app.feedback_events for select to %s using
  (app.platform_role() is not null or (not internal and exists
    (select 1 from app.feedback f where f.id=feedback_id and f.auth_user_id=app.actor_id())))$policy$,runtime_roles);
  execute format($policy$create policy feedback_events_create on app.feedback_events for insert to %s with check
  (actor_user_id=app.actor_id() and ((author_kind='ADMIN' and app.platform_role() is not null)
    or (author_kind='USER' and not internal and exists
      (select 1 from app.feedback f where f.id=feedback_id and f.auth_user_id=app.actor_id()))))$policy$,runtime_roles);
  revoke all on app.feedback,app.feedback_events from public,anon,authenticated;
  execute format('revoke all on app.feedback,app.feedback_events from %s',runtime_roles);
  execute format($policy$grant select,insert,update on app.feedback to %s$policy$,runtime_roles);
  execute format($policy$grant select,insert on app.feedback_events to %s$policy$,runtime_roles);
end $feedback_roles$;
