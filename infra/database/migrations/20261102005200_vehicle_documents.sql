-- Private fleet compliance evidence. Review is simulated; no official RC/permit lookup is implied.
create table app.vehicle_documents (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null,
  owner_business_id uuid not null,
  document_type text not null check (document_type in (
    'REGISTRATION_CERTIFICATE','FITNESS_CERTIFICATE','INSURANCE_POLICY',
    'POLLUTION_UNDER_CONTROL','NATIONAL_PERMIT')),
  document_number text,
  file_name text not null check (char_length(file_name) between 1 and 180),
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('application/pdf','image/jpeg','image/png')),
  file_size_bytes integer not null check (file_size_bytes between 1 and 10485760),
  status text not null default 'UPLOAD_PENDING'
    check (status in ('UPLOAD_PENDING','PENDING_REVIEW','DEMO_VERIFIED','REJECTED')),
  rejection_reason text,
  uploaded_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by_auth_user_id text references better_auth."user"(id),
  valid_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (vehicle_id,owner_business_id) references app.vehicles(id,owner_business_id),
  check (document_type='REGISTRATION_CERTIFICATE' or valid_until is not null),
  check (status='UPLOAD_PENDING' or uploaded_at is not null),
  check ((status in ('DEMO_VERIFIED','REJECTED')) = (reviewed_at is not null)),
  check ((status in ('DEMO_VERIFIED','REJECTED')) = (reviewed_by_auth_user_id is not null)),
  check ((status='REJECTED') = (rejection_reason is not null))
);
create index vehicle_documents_vehicle_history_idx
  on app.vehicle_documents (vehicle_id,document_type,created_at desc,id desc);
create index vehicle_documents_owner_idx
  on app.vehicle_documents (owner_business_id,created_at desc,id desc);
create index vehicle_documents_reviewer_idx on app.vehicle_documents (reviewed_by_auth_user_id)
  where reviewed_by_auth_user_id is not null;

alter table app.vehicle_documents enable row level security;
create policy vehicle_documents_read on app.vehicle_documents for select to vt_api
  using (app.actor_member(owner_business_id));
create policy vehicle_documents_create on app.vehicle_documents for insert to vt_api
  with check (app.actor_member(owner_business_id) and status='UPLOAD_PENDING'
    and uploaded_at is null and reviewed_at is null and reviewed_by_auth_user_id is null);
create policy vehicle_documents_write on app.vehicle_documents for update to vt_api
  using (app.actor_member(owner_business_id)) with check (app.actor_member(owner_business_id));
revoke delete on app.vehicle_documents from vt_api;

create function app.guard_vehicle_document_update() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if (new.id,new.vehicle_id,new.owner_business_id,new.document_type,new.document_number,
      new.file_name,new.storage_path,new.mime_type,new.file_size_bytes,new.valid_until,new.created_at)
     is distinct from
     (old.id,old.vehicle_id,old.owner_business_id,old.document_type,old.document_number,
      old.file_name,old.storage_path,old.mime_type,old.file_size_bytes,old.valid_until,old.created_at) then
    raise exception 'Vehicle document identity and declared metadata are immutable' using errcode='23514';
  end if;
  if old.status='UPLOAD_PENDING' and new.status='PENDING_REVIEW' then
    if new.uploaded_at is null or new.reviewed_at is not null or new.reviewed_by_auth_user_id is not null then
      raise exception 'Invalid upload completion' using errcode='23514';
    end if;
  elsif old.status='PENDING_REVIEW' and new.status in ('DEMO_VERIFIED','REJECTED') then
    if not exists (select 1 from app.business_memberships m where m.business_id=old.owner_business_id
      and m.auth_user_id=app.actor_id() and m.status='ACTIVE' and m.role='OWNER')
      or new.reviewed_by_auth_user_id is distinct from app.actor_id() then
      raise exception 'Only the fleet owner may make a demo review decision' using errcode='42501';
    end if;
    if new.uploaded_at is distinct from old.uploaded_at or new.reviewed_at is null
      or (new.status='DEMO_VERIFIED' and new.valid_until is not null
        and new.valid_until < (now() at time zone 'Asia/Kolkata')::date) then
      raise exception 'Invalid demo review decision' using errcode='23514';
    end if;
  else
    raise exception 'Invalid vehicle document transition' using errcode='23514';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger guard_vehicle_document_update before update on app.vehicle_documents
  for each row execute function app.guard_vehicle_document_update();
