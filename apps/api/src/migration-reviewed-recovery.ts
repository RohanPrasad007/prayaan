import type { Client } from 'pg';

/** Reviewed legacy exception, not reconstructed original SQL or a replacement checksum.
 * The ledger remains immutable. No SQL for this external row is ever replayed.
 * Only its independently observed column/FK effect is verified here.
 */
export const reviewedRecovery = {
  projectRef: 'aqziacloliklfqxvtzjj',
  history: {
    version: '20261211016700',
    filename: '20261211016700_listing_default_packing_profile.sql',
    checksum:
      'a8273135cf925aff6fa73eec9ba14162afc6211508cd929eb08b32158554fb9b',
  },
  earlier: {
    version: '20261210016700',
    name: '20261210016700_canonical_fleet_corridors.sql',
    checksum:
      'abb1764df52581404a639c2ec1b6098253eb5b6d4b821db6d50c277454800da7',
  },
} as const;

type History = {
  version: string;
  filename: string;
  checksum: string;
  source?: string;
};
export function matchesReviewedExternal(row: History, url: string) {
  const target = new URL(url);
  const canonicalTarget =
    target.hostname === `db.${reviewedRecovery.projectRef}.supabase.co` ||
    (target.hostname.endsWith('.pooler.supabase.com') &&
      target.username.split('.').at(-1) === reviewedRecovery.projectRef);
  return (
    canonicalTarget &&
    row.version === reviewedRecovery.history.version &&
    row.filename === reviewedRecovery.history.filename &&
    row.checksum === reviewedRecovery.history.checksum &&
    row.source === 'APPLIED'
  );
}

export function matchesReviewedGap(
  issue: { code: string; version: string; filename: string },
  file?: {
    version: string;
    name: string;
    compatibleChecksums: ReadonlySet<string>;
  },
) {
  return (
    issue.code === 'HISTORY_GAP' &&
    issue.version === reviewedRecovery.earlier.version &&
    issue.filename === reviewedRecovery.earlier.name &&
    file?.version === issue.version &&
    file.name === issue.filename &&
    file.compatibleChecksums.has(reviewedRecovery.earlier.checksum)
  );
}

export async function verifyReviewedExternal(
  client: Client,
  history: readonly History[],
  url: string,
) {
  const row = history.find(
    (entry) => entry.version === reviewedRecovery.history.version,
  );
  if (!row || !matchesReviewedExternal(row, url)) return [];
  const effect = await client.query(`select exists (
    select 1 from pg_attribute a
    left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
    where a.attrelid='app.product_lots'::regclass and a.attname='default_packing_profile_id'
      and not a.attisdropped and a.atttypid='uuid'::regtype and not a.attnotnull and d.oid is null
  ) and exists (
    select 1 from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and a.attname='default_packing_profile_id'
    join pg_attribute referenced on referenced.attrelid=c.confrelid and referenced.attname='id'
    where c.conrelid='app.product_lots'::regclass and c.confrelid='app.seller_packing_profiles'::regclass
      and c.contype='f' and c.convalidated and c.conkey=array[a.attnum]::smallint[]
      and c.confkey=array[referenced.attnum]::smallint[] and c.confdeltype='a' and c.confupdtype='a'
  ) as verified`);
  if (effect.rows[0]?.verified !== true)
    throw new Error(
      'Reviewed external migration effect differs: refusing history recovery',
    );
  return [row];
}
