import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config();
dotenv.config({ path: path.resolve(currentDir, '../.env') });
import pg from 'pg';

// Provisions the restricted runtime login password from RUNTIME_DB_PASSWORD. Run once per
// database after the migrations:
//   RUNTIME_DB_PASSWORD=<long random> npm run --workspace=@vt/api set-runtime-password
const role =
  process.argv.find((arg) => arg.startsWith('--role='))?.slice(7) ??
  'prayaan_api';
if (role !== 'prayaan_api') throw new Error('Unsupported runtime role');
const password = process.env.RUNTIME_DB_PASSWORD;
if (!password || password.length < 16) {
  console.error('Set RUNTIME_DB_PASSWORD to at least 16 characters first');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}

const admin = new pg.Client({ connectionString: process.env.DATABASE_URL });
try {
  await admin.connect();
  const attributes = await admin.query(
    "select rolsuper,rolbypassrls,rolcreaterole,rolcreatedb,rolreplication,has_schema_privilege(rolname,'better_auth','USAGE') as auth_access from pg_roles where rolname=$1",
    [role],
  );
  if (!attributes.rows[0]) {
    console.error(
      `${role} does not exist — apply infra/database/migrations first`,
    );
    process.exit(1);
  }
  if (
    attributes.rows[0].rolsuper ||
    attributes.rows[0].rolbypassrls ||
    attributes.rows[0].rolcreaterole ||
    attributes.rows[0].rolcreatedb ||
    attributes.rows[0].rolreplication ||
    attributes.rows[0].auth_access
  )
    throw new Error('Runtime role is privileged');
  // ALTER ROLE cannot take bind parameters; escape the literal properly.
  await admin.query(
    `alter role ${role} login password '${password.replace(/'/g, "''")}'`,
  );
  const url = new URL(process.env.DATABASE_URL);
  const ref = decodeURIComponent(url.username).split('.').at(-1);
  url.username = url.hostname.endsWith('.pooler.supabase.com')
    ? `${role}.${ref}`
    : role;
  url.password = password;

  console.log(`${role} restricted login password set.`);
  if (process.argv.includes('--show-url')) {
    console.log(`RUNTIME_DATABASE_URL=${url.toString()}`);
  } else {
    console.log(
      'Set RUNTIME_DATABASE_URL in apps/api/.env using this password and the same database endpoint. Pass --show-url to print the complete URL explicitly.',
    );
  }
} catch (error) {
  console.error(
    'Failed to set runtime password:',
    error instanceof Error ? error.message : error,
  );
  process.exit(1);
} finally {
  await admin.end();
}
