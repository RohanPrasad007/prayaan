-- Keep existing reviewed mappings valid while allowing an operator to narrow
-- a commodity reference to an exact source market and grade.
alter table app.market_commodity_mappings
  add column source_market text check (source_market is null or
    (length(source_market) between 1 and 120 and source_market=btrim(source_market))),
  add column source_grade text check (source_grade is null or
    (length(source_grade) between 1 and 80 and source_grade=btrim(source_grade)));
