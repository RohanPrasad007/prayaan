-- Keep PostgreSQL search inside the existing restricted app schema.
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

create index if not exists product_lots_text_search_idx on app.product_lots
  using gin (to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(description,'')));
create index if not exists product_lots_title_trgm_idx on app.product_lots
  using gin (title extensions.gin_trgm_ops);
