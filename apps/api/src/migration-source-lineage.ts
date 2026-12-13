import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

type Entry = {
  filename: string;
  normalizedSourceChecksum: string;
  priorChecksums: string[];
};
const manifest = JSON.parse(
  readFileSync(
    new URL(
      '../../../infra/database/migration-source-lineage.json',
      import.meta.url,
    ),
    'utf8',
  ),
) as { migrations: Record<string, Entry> };

/** Explicit source normalization lineage; never changes or replays applied history.
 * Prior hashes are accepted only for this exact reviewed replacement source.
 * An unrelated subsequent edit still fails the ordinary checksum checks.
 */
export function reviewedSourceChecksums(
  name: string,
  sql: string,
): readonly string[] {
  const version = name.slice(0, 14);
  const entry = manifest.migrations[version];
  if (!entry) return [];
  const checksum = createHash('sha256')
    .update(sql.replace(/\r\n/g, '\n'))
    .digest('hex');
  if (
    entry.filename !== name ||
    entry.normalizedSourceChecksum !== checksum ||
    !entry.priorChecksums.length ||
    entry.priorChecksums.some((hash) => !/^[a-f0-9]{64}$/.test(hash))
  )
    throw Error(`Reviewed migration source lineage differs: ${name}`);
  return entry.priorChecksums;
}
