-- Operator-reviewed links from the VT catalogue to exact AGMARKNET
-- query names. No mapping is inferred from a similar-looking product label.
create table app.market_commodity_mappings (
  id uuid primary key default gen_random_uuid(),
  commodity_id uuid not null references app.commodities(id) on delete cascade,
  source_commodity text not null check (length(source_commodity) between 2 and 80 and source_commodity=btrim(source_commodity)),
  state text not null default '' check (length(state) <= 80 and state=btrim(state)),
  source_variety text check (source_variety is null or (length(source_variety) between 1 and 80 and source_variety=btrim(source_variety))),
  reviewed_by text not null check (length(reviewed_by) between 2 and 120 and reviewed_by=btrim(reviewed_by)),
  reviewed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create unique index market_commodity_mapping_scope_idx
  on app.market_commodity_mappings (commodity_id,lower(state));
create index market_commodity_mapping_source_idx
  on app.market_commodity_mappings (lower(source_commodity),lower(state));
alter table app.market_commodity_mappings enable row level security;
grant select on app.market_commodity_mappings to vt_api;
create policy market_commodity_mappings_read on app.market_commodity_mappings
  for select to vt_api using (true);
