-- Runtime writes must preserve submitted terms. Application routes change
-- statuses only; owner maintenance/migration commands remain outside this guard.
create function app.guard_rfq_runtime_update() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if current_user <> 'vt_api' then return new; end if;
  if (old.public_ref,old.buyer_business_id,old.created_by_auth_user_id,
      old.response_due_at,old.created_at)
     is distinct from
     (new.public_ref,new.buyer_business_id,new.created_by_auth_user_id,
      new.response_due_at,new.created_at)
     or new.version <> old.version+1 then
    raise exception 'RFQ terms are immutable' using errcode='23514';
  end if;
  if not (
    (old.status='DRAFT' and new.status in ('OPEN','CANCELLED'))
    or (old.status='OPEN' and new.status in ('CLOSED','AWARDED','CANCELLED'))
    or (old.status='CLOSED' and new.status in ('AWARDED','CANCELLED'))
  ) then
    raise exception 'Invalid RFQ transition' using errcode='23514';
  end if;
  if (new.status='AWARDED') <> (new.awarded_bid_id is not null) then
    raise exception 'Awarded bid reference mismatch' using errcode='23514';
  end if;
  return new;
end $$;
create trigger rfq_runtime_update_guard before update on app.rfqs
for each row execute function app.guard_rfq_runtime_update();

create function app.guard_rfq_bid_runtime_update() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if current_user <> 'vt_api' then return new; end if;
  if (old.rfq_id,old.seller_business_id,old.submitted_by_auth_user_id,
      old.valid_until,old.total_minor,old.currency,old.created_at)
     is distinct from
     (new.rfq_id,new.seller_business_id,new.submitted_by_auth_user_id,
      new.valid_until,new.total_minor,new.currency,new.created_at)
     or new.version <> old.version+1 then
    raise exception 'Submitted bid terms are immutable' using errcode='23514';
  end if;
  if old.status <> 'SUBMITTED' or not (
    (new.status='WITHDRAWN' and app.actor_member(old.seller_business_id))
    or (new.status in ('ACCEPTED','REJECTED') and app.actor_rfq_buyer(old.rfq_id))
  ) then
    raise exception 'Invalid bid transition' using errcode='23514';
  end if;
  return new;
end $$;
create trigger rfq_bid_runtime_update_guard before update on app.rfq_bids
for each row execute function app.guard_rfq_bid_runtime_update();

drop policy rfqs_create on app.rfqs;
create policy rfqs_create on app.rfqs for insert to vt_api
  with check (created_by_auth_user_id=app.actor_id() and app.actor_member(buyer_business_id)
    and app.actor_has_capability(buyer_business_id,'BUYER')
    and status='DRAFT' and version=1 and awarded_bid_id is null and published_at is null);

drop policy rfq_items_create on app.rfq_items;
create policy rfq_items_create on app.rfq_items for insert to vt_api
  with check (app.actor_rfq_buyer(rfq_id)
    and exists (select 1 from app.rfqs r where r.id=rfq_id and r.status='DRAFT'));

drop policy rfq_bids_create on app.rfq_bids;
create policy rfq_bids_create on app.rfq_bids for insert to vt_api
  with check (submitted_by_auth_user_id=app.actor_id()
    and app.actor_member(seller_business_id)
    and app.actor_has_capability(seller_business_id,'SELLER')
    and status='SUBMITTED' and version=1
    and exists (select 1 from app.rfqs r where r.id=rfq_id and r.status='OPEN'
      and r.response_due_at>now() and r.buyer_business_id<>seller_business_id));

drop policy rfq_bid_items_create on app.rfq_bid_items;
create policy rfq_bid_items_create on app.rfq_bid_items for insert to vt_api
  with check (exists (select 1 from app.rfq_bids b join app.rfqs r on r.id=b.rfq_id
    where b.id=bid_id and b.rfq_id=rfq_bid_items.rfq_id
      and b.status='SUBMITTED' and r.status='OPEN' and r.response_due_at>now()
      and app.actor_member(b.seller_business_id)));
