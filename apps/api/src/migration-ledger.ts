import type pg from 'pg';

export function assertMigrationConnection(
  connectionString: string,
  mode: string,
): void {
  const target = new URL(connectionString);
  const supabase =
    target.hostname.endsWith('.pooler.supabase.com') ||
    /^db\.[a-z0-9]+\.supabase\.co$/i.test(target.hostname);
  if (mode !== 'status' && supabase && target.port === '6543')
    throw new Error(
      'Migration writes require the owner session/direct connection on port5432; transaction pooling cannot preserve session advisory locks.',
    );
}

// Hold the old key until every deployed/seed runner has switched. Taking both
// in this fixed order prevents old and new runners from applying concurrently.
export const migrationLockKeys = [
  'vt:migrations',
  'prayaan:migrations',
] as const;
export async function migrationLedger(
  client: Pick<pg.Client, 'query'>,
): Promise<'prayaan_meta.schema_migrations' | 'vt_meta.schema_migrations'> {
  const result = await client.query<{ present: boolean }>(
    "select to_regclass('prayaan_meta.schema_migrations') is not null as present",
  );
  return result.rows[0]?.present
    ? 'prayaan_meta.schema_migrations'
    : 'vt_meta.schema_migrations';
}
