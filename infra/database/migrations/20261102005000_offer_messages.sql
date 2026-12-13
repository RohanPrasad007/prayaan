-- Conversation messages are separate from immutable commercial terms and responses.
create table app.offer_messages (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references app.offers(id) on delete cascade,
  sender_business_id uuid not null references app.businesses(id),
  sender_auth_user_id text not null references better_auth."user"(id),
  message text not null check (char_length(btrim(message)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index offer_messages_history_idx on app.offer_messages (offer_id, created_at desc, id desc);

alter table app.offer_messages enable row level security;
create policy offer_messages_read on app.offer_messages for select to vt_api
  using (app.actor_offer_visible(offer_id));
create policy offer_messages_create on app.offer_messages for insert to vt_api
  with check (sender_auth_user_id=app.actor_id()
    and app.actor_member(sender_business_id)
    and exists (
      select 1 from app.offers o where o.id=offer_id
        and sender_business_id in (o.seller_business_id,o.buyer_business_id)
        and o.status in ('DRAFT','OPEN','COUNTERED','ACCEPTED')
        and (o.status<>'DRAFT' or sender_business_id=o.seller_business_id)
        and (o.status='ACCEPTED' or o.valid_until>now())
    ));
-- Messages are append-only, including for the API role.
revoke update, delete on app.offer_messages from vt_api;
