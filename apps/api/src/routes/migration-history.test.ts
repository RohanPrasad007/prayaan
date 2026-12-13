import { expect, it } from 'vitest';
import { inspectMigrationHistory } from '../migration-history.js';
const files = [
  {
    version: '20261210016600',
    name: '20261210016600_window.sql',
    compatibleChecksums: new Set(['lf', 'crlf']),
  },
  {
    version: '20261210016700',
    name: '20261210016700_corridors.sql',
    compatibleChecksums: new Set(['corridors']),
  },
  {
    version: '20261211016800',
    name: '20261211016800_packing.sql',
    compatibleChecksums: new Set(['packing']),
  },
];
const base = {
  version: files[0]!.version,
  filename: files[0]!.name,
  checksum: 'lf',
};
it('accepts an ordered prefix without treating pending later migrations as applied', () => {
  expect(inspectMigrationHistory(files, [base])).toEqual({
    highestApplied: base.version,
    issues: [],
  });
});
it('reports both an orphan applied file and an earlier gap instead of hiding the gap behind the first error', () => {
  const result = inspectMigrationHistory(files, [
    base,
    {
      version: '20261211016700',
      filename: '20261211016700_external.sql',
      checksum: 'external',
    },
  ]);
  expect(result.issues.map((i) => i.code)).toEqual([
    'MISSING_FILE',
    'HISTORY_GAP',
  ]);
  expect(result.issues[1]?.version).toBe('20261210016700');
});
it.each(['FILENAME_MISMATCH', 'CHECKSUM_MISMATCH'])(
  'rejects %s in an applied row',
  (reason) => {
    const changed = {
      ...base,
      ...(reason === 'FILENAME_MISMATCH'
        ? { filename: 'renamed.sql' }
        : { checksum: 'tampered' }),
    };
    expect(
      inspectMigrationHistory(files, [changed]).issues.map((i) => i.code),
    ).toEqual([reason]);
  },
);
it('accepts only the explicitly compatible line-ending checksums', () => {
  expect(
    inspectMigrationHistory(files, [{ ...base, checksum: 'crlf' }]).issues,
  ).toEqual([]);
});
it('does not infer an unknown migration as trusted just because its version is newer', () => {
  expect(
    inspectMigrationHistory([], [{ ...base, version: '99999999999999' }])
      .issues[0]?.code,
  ).toBe('MISSING_FILE');
});
