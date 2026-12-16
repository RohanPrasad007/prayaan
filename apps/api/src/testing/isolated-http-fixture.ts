import { pool } from '../db.js';
import { assertIsolatedAdminFixture } from '../isolated-admin-fixture.js';

/** Fail before provisioning identities if either SQL or HTTP could target real data. */
export async function assertIsolatedHttpFixture(base: string) {
  assertIsolatedAdminFixture();
  const url = new URL(base);
  if (
    url.protocol !== 'http:' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  )
    throw new Error('HTTP fixtures require an isolated loopback HTTP server');
  const role = (
    await pool.query(`select rolsuper,rolbypassrls,rolname in ('vt_api','prayaan_api') as restricted,
    has_schema_privilege(current_user,'better_auth','usage') as auth_schema from pg_roles where rolname=current_user`)
  ).rows[0];
  if (
    !role ||
    role.rolsuper ||
    role.rolbypassrls ||
    !role.restricted ||
    role.auth_schema
  )
    throw new Error(
      'HTTP fixtures require the restricted runtime without superuser, BYPASSRLS or auth-schema access',
    );
}
