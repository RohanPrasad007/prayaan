-- Business defaults stay private. A buyer can snapshot a seller's designated
-- pickup contact only after an order item for that seller exists.
create table app.business_operation_contacts (
  business_id uuid not null references app.businesses(id),
  kind text not null check (kind in ('PICKUP','DELIVERY')),
  contact_name text not null check (char_length(btrim(contact_name)) between 2 and 160),
  phone_e164 text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  phone_verification text not null check (phone_verification in ('ACCOUNT_MATCH','UNVERIFIED','MISSING')),
  check ((phone_e164 is null) = (phone_verification='MISSING')),
  updated_by text not null references better_auth."user"(id),
  updated_at timestamptz not null default now(),
  primary key (business_id,kind)
);
alter table app.business_operation_contacts enable row level security;
create policy business_operation_contacts_read on app.business_operation_contacts for select to vt_api
  using (app.actor_member(business_id));
create policy business_operation_contacts_write on app.business_operation_contacts for insert to vt_api
  with check (app.actor_member(business_id) and updated_by=app.actor_id());
create policy business_operation_contacts_update on app.business_operation_contacts for update to vt_api
  using (app.actor_member(business_id))
  with check (app.actor_member(business_id) and updated_by=app.actor_id());
grant select,insert,update on app.business_operation_contacts to vt_api;

create function app.booking_operation_contact(p_order_id uuid,p_business_id uuid,p_kind text)
returns table (contact_name text,phone_e164 text,phone_verification text)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select bc.contact_name,bc.phone_e164,bc.phone_verification
  from app.orders o
  join app.business_operation_contacts bc on bc.business_id=p_business_id and bc.kind=p_kind
  where o.id=p_order_id and app.actor_order_buyer(o.id)
    and ((p_kind='DELIVERY' and p_business_id=o.buyer_business_id)
      or (p_kind='PICKUP' and exists (
        select 1 from app.order_items i where i.order_id=o.id and i.seller_business_id=p_business_id
      )));
$$;
revoke all on function app.booking_operation_contact(uuid,uuid,text) from public;
grant execute on function app.booking_operation_contact(uuid,uuid,text) to vt_api;

create table app.consignment_contact_changes (
  id uuid primary key default gen_random_uuid(),
  consignment_id uuid not null references app.consignments(id),
  kind text not null check (kind in ('PICKUP','DELIVERY')),
  actor_user_id text not null references better_auth."user"(id),
  previous_contact jsonb not null,
  current_contact jsonb not null,
  created_at timestamptz not null default now()
);
create index consignment_contact_changes_history_idx on app.consignment_contact_changes(consignment_id,created_at,id);
alter table app.consignment_contact_changes enable row level security;
create policy consignment_contact_changes_read on app.consignment_contact_changes for select to vt_api
  using (exists (select 1 from app.consignments c where c.id=consignment_id and app.actor_order_side(c.order_id)));
create policy consignment_contact_changes_create on app.consignment_contact_changes for insert to vt_api
  with check (actor_user_id=app.actor_id() and exists (
    select 1 from app.consignments c where c.id=consignment_id and app.actor_order_side(c.order_id)
  ));
grant select,insert on app.consignment_contact_changes to vt_api;
