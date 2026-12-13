-- The extensions schema stays outside exposed API schemas. The restricted
-- runtime role needs USAGE to call PostGIS and pg_trgm functions explicitly.
grant usage on schema extensions to vt_api;
