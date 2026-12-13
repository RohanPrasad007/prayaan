-- Direct payer-to-payee bank transfers. VT never receives or settles funds.
create table app.bank_beneficiary_versions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references app.businesses(id) on delete restrict,
  version integer not null check (version>0),
  account_holder text not null check (length(account_holder) between 3 and 160),
  ifsc text not null check (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  account_last4 text not null check (account_last4 ~ '^[0-9]{4}$'),
  account_ciphertext text not null,
  created_by text not null references better_auth."user"(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (business_id,version)
);
create index bank_beneficiary_current on app.bank_beneficiary_versions(business_id,version desc);

create table app.direct_bank_instructions (
  id uuid primary key default gen_random_uuid(),
  consignment_id uuid not null references app.consignments(id) on delete restrict,
  purpose text not null check (purpose in ('GOODS','FREIGHT')),
  payer_business_id uuid not null references app.businesses(id) on delete restrict,
  payee_business_id uuid not null references app.businesses(id) on delete restrict,
  beneficiary_version_id uuid not null references app.bank_beneficiary_versions(id) on delete restrict,
  amount_minor bigint not null check (amount_minor>0),
  currency text not null default 'INR' check (currency='INR'),
  order_version integer not null check (order_version>0),
  freight_estimate_id uuid references app.freight_estimates(id) on delete restrict,
  payment_reference text not null unique,
  status text not null default 'INSTRUCTED' check (status in
    ('INSTRUCTED','ACKNOWLEDGED','PAYER_CLAIMED','PAYEE_CONFIRMED','DISPUTED','REVERSED','VOIDED')),
  claimed_utr text,
  claimed_amount_minor bigint,
  confirmed_amount_minor bigint,
  created_by text not null references better_auth."user"(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (payer_business_id<>payee_business_id),
  check ((purpose='FREIGHT' and freight_estimate_id is not null)
    or (purpose='GOODS' and freight_estimate_id is null)),
  check (claimed_amount_minor is null or claimed_amount_minor>0),
  check (confirmed_amount_minor is null or confirmed_amount_minor>0)
);
create unique index direct_bank_current_instruction on app.direct_bank_instructions(consignment_id,purpose)
  where status not in ('VOIDED','REVERSED');
-- One bank transfer cannot be claimed against multiple VT instructions by the same payer.
create unique index direct_bank_payer_utr on app.direct_bank_instructions(payer_business_id,claimed_utr)
  where claimed_utr is not null;
create index direct_bank_party_history on app.direct_bank_instructions(payer_business_id,created_at desc,id desc);
create index direct_bank_payee_history on app.direct_bank_instructions(payee_business_id,created_at desc,id desc);

create table app.direct_bank_events (
  id uuid primary key default gen_random_uuid(),
  instruction_id uuid not null references app.direct_bank_instructions(id) on delete restrict,
  kind text not null check (kind in
    ('INSTRUCTED','BENEFICIARY_ACKNOWLEDGED','PAYER_CLAIMED','PAYEE_CONFIRMED','DISPUTED','DISPUTE_WITHDRAWN','REVERSED','VOIDED')),
  actor_user_id text not null references better_auth."user"(id) on delete restrict,
  business_id uuid not null references app.businesses(id) on delete restrict,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index direct_bank_event_history on app.direct_bank_events(instruction_id,created_at,id);

alter table app.bank_beneficiary_versions enable row level security;
alter table app.direct_bank_instructions enable row level security;
alter table app.direct_bank_events enable row level security;
grant select,insert on app.bank_beneficiary_versions to vt_api;
grant select,insert,update on app.direct_bank_instructions to vt_api;
grant select,insert on app.direct_bank_events to vt_api;
create policy bank_beneficiary_read on app.bank_beneficiary_versions for select to vt_api
  using (app.actor_member(business_id) or exists (
    select 1 from app.direct_bank_instructions i where i.beneficiary_version_id=bank_beneficiary_versions.id
      and app.actor_member(i.payer_business_id)) or exists (
    select 1 from app.consignments c join app.orders o on o.id=c.order_id
    where app.actor_member(o.buyer_business_id) and c.status<>'CANCELLED'
      and (c.seller_business_id=business_id or exists (
        select 1 from app.freight_estimates f where f.consignment_id=c.id
          and f.carrier_business_id=business_id and f.accepted_at is not null
          and f.superseded_at is null and f.source='CARRIER_QUOTE'))));
create policy bank_beneficiary_create on app.bank_beneficiary_versions for insert to vt_api
  with check (created_by=app.actor_id() and exists (select 1 from app.business_memberships m
    where m.business_id=bank_beneficiary_versions.business_id and m.auth_user_id=app.actor_id()
      and m.status='ACTIVE' and m.role='OWNER'));
create policy direct_bank_read on app.direct_bank_instructions for select to vt_api
  using (app.actor_member(payer_business_id) or app.actor_member(payee_business_id) or app.platform_role() is not null);
create policy direct_bank_insert on app.direct_bank_instructions for insert to vt_api
  with check (created_by=app.actor_id() and exists (select 1 from app.business_memberships m
    where m.business_id=direct_bank_instructions.payer_business_id and m.auth_user_id=app.actor_id()
      and m.status='ACTIVE' and m.role='OWNER'));
create policy direct_bank_update on app.direct_bank_instructions for update to vt_api
  using (exists (select 1 from app.business_memberships m where m.auth_user_id=app.actor_id()
    and m.business_id in (payer_business_id,payee_business_id) and m.status='ACTIVE' and m.role='OWNER'))
  with check (exists (select 1 from app.business_memberships m where m.auth_user_id=app.actor_id()
    and m.business_id in (payer_business_id,payee_business_id) and m.status='ACTIVE' and m.role='OWNER'));
create policy direct_bank_events_read on app.direct_bank_events for select to vt_api
  using (exists (select 1 from app.direct_bank_instructions i where i.id=instruction_id));
create policy direct_bank_events_insert on app.direct_bank_events for insert to vt_api
  with check (actor_user_id=app.actor_id() and exists (
    select 1 from app.business_memberships m where m.auth_user_id=app.actor_id()
      and m.business_id=direct_bank_events.business_id and m.status='ACTIVE' and m.role='OWNER')
    and exists (select 1 from app.direct_bank_instructions i where i.id=instruction_id
      and business_id in (i.payer_business_id,i.payee_business_id)));
