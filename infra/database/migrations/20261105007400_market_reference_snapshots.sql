-- Operator-selected exact source queries. Market records are reference data,
-- never an authority for listing prices, offers, order money or settlement.
create table app.market_reference_watches (
  id uuid primary key default gen_random_uuid(),
  commodity text not null check (length(commodity) between 2 and 80 and commodity=btrim(commodity)),
  state text not null default '' check (length(state) <= 80 and state=btrim(state)),
  next_refresh_at timestamptz not null default now(),
  locked_at timestamptz,
  lease_id uuid,
  last_success_at timestamptz,
  last_error_code text,
  created_at timestamptz not null default now()
);
create unique index market_reference_watches_query_idx
  on app.market_reference_watches (lower(commodity),lower(state));
create index market_reference_watches_due_idx
  on app.market_reference_watches (next_refresh_at,id);

-- Append-only observed pages preserve source date and let an unavailable
-- provider fall back to a labelled older page for the exact same query.
create table app.market_reference_snapshots (
  id uuid primary key default gen_random_uuid(),
  watch_id uuid not null references app.market_reference_watches(id) on delete cascade,
  source_resource_id uuid not null,
  offset_rows integer not null check (offset_rows between 0 and 10000),
  limit_rows integer not null check (limit_rows between 1 and 99),
  prices jsonb not null check (jsonb_typeof(prices)='array'),
  has_more boolean not null,
  fetched_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index market_reference_snapshots_latest_idx
  on app.market_reference_snapshots (watch_id,offset_rows,limit_rows,fetched_at desc,id desc);

alter table app.market_reference_watches enable row level security;
alter table app.market_reference_snapshots enable row level security;
grant select on app.market_reference_watches,app.market_reference_snapshots to vt_api;
create policy market_reference_watches_read on app.market_reference_watches
  for select to vt_api using (true);
create policy market_reference_snapshots_read on app.market_reference_snapshots
  for select to vt_api using (true);
