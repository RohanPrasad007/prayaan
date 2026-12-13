import type { PoolClient } from 'pg';
import { config } from './config.js';
/** Privileged fixtures must never create grants or reuse real staff on shared VT. */
export function assertIsolatedAdminFixture() {
  for (const raw of [
    config.DATABASE_URL,
    config.RUNTIME_DATABASE_URL ?? config.DATABASE_URL,
  ]) {
    const url = new URL(raw);
    if (
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      !/(?:^|[_-])test(?:$|[_-])/.test(url.pathname.slice(1))
    )
      throw new Error(
        'Privileged Admin fixtures require an isolated loopback *_test database. Never run this suite on shared VT.',
      );
  }
}
export async function isolatedFixtureRoster(
  client: Pick<PoolClient, 'query'>,
  emails: string[],
  roles: ('ADMIN' | 'SUPER_ADMIN')[],
) {
  assertIsolatedAdminFixture();
  const available = [
    '007rohanprasad@gmail.com',
    'niyazumra3@gmail.com',
    'shivendrasinghkushwah00n@gmail.com',
  ];
  for (const [index, email] of emails.entries()) {
    const fixed =
      roles[index] === 'SUPER_ADMIN'
        ? 'lakshaygoyal5280@gmail.com'
        : available.shift();
    if (!fixed)
      throw new Error('Only three isolated Admin fixtures are supported');
    const updated = await client.query(
      'update better_auth."user" set email=$2 where lower(email)=$1 returning id',
      [email.toLowerCase(), fixed],
    );
    if (updated.rowCount !== 1)
      throw new Error('Isolated fixture identity missing');
    await client.query(
      'update app.platform_admin_roster set active=true where email=$1 and role=$2',
      [fixed, roles[index]],
    );
  }
}
