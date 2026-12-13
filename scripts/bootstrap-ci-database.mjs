import pg from 'pg';

const adminUrl = process.env.CI_POSTGRES_ADMIN_URL;
const databaseUrl = process.env.DATABASE_URL;

if (process.env.CI !== 'true') {
  throw new Error('bootstrap-ci-database may only run in CI');
}
if (!adminUrl || !databaseUrl) {
  throw new Error('CI_POSTGRES_ADMIN_URL and DATABASE_URL are required');
}

const adminTarget = new URL(adminUrl);
const databaseTarget = new URL(databaseUrl);
const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
if (
  !loopbackHosts.has(adminTarget.hostname) ||
  !loopbackHosts.has(databaseTarget.hostname)
) {
  throw new Error('CI database bootstrap refuses non-loopback hosts');
}
if (
  adminTarget.hostname !== databaseTarget.hostname ||
  adminTarget.port !== databaseTarget.port
) {
  throw new Error(
    'CI admin and test database URLs must target the same local server',
  );
}

const databaseName = decodeURIComponent(databaseTarget.pathname.slice(1));
if (databaseName !== 'prayaan_test') {
  throw new Error('CI database bootstrap only creates prayaan_test');
}

const client = new pg.Client({ connectionString: adminUrl });
await client.connect();
try {
  await client.query(`do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then
      create role anon nologin;
    end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then
      create role authenticated nologin;
    end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then
      create role service_role nologin;
    end if;
  end $$`);

  const existing = await client.query(
    'select 1 from pg_database where datname = $1',
    [databaseName],
  );
  if (!existing.rowCount) {
    // The database name is fixed above. CREATE DATABASE does not accept bind parameters.
    await client.query('create database "prayaan_test" template template0');
  }
  console.log(
    'Prepared isolated VT CI database and Supabase-compatible roles.',
  );
} finally {
  await client.end();
}
