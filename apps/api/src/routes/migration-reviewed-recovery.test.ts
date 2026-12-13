import type { Client } from 'pg';
import { expect, it, vi } from 'vitest';
import { inspectMigrationHistory } from '../migration-history.js';
import {
  reviewedRecovery,
  matchesReviewedExternal,
  matchesReviewedGap,
  verifyReviewedExternal,
} from '../migration-reviewed-recovery.js';
const history = { ...reviewedRecovery.history, source: 'APPLIED' };
const target =
  'postgresql://postgres.aqziacloliklfqxvtzjj@aws-1-ap-south-1.pooler.supabase.com/postgres';
const file = {
  ...reviewedRecovery.earlier,
  compatibleChecksums: new Set([reviewedRecovery.earlier.checksum]),
};
it('accepts only the exact externally recorded row on the canonical database, without rewriting it', () => {
  expect(matchesReviewedExternal(history, target)).toBe(true);
  for (const changed of [
    { ...history, checksum: 'tampered' },
    { ...history, filename: 'renamed.sql' },
    { ...history, source: 'ADOPTED' },
    { ...history, version: '99999999999999' },
  ])
    expect(matchesReviewedExternal(changed, target)).toBe(false);
  expect(
    matchesReviewedExternal(
      history,
      'postgresql://postgres@another.example.invalid/postgres',
    ),
  ).toBe(false);
  expect(
    matchesReviewedExternal(
      history,
      'postgresql://postgres@aqziacloliklfqxvtzjj.attacker.invalid/postgres',
    ),
  ).toBe(false);
});
it('does not approve an earlier gap, unknown external row or changed source file merely because recovery exists', () => {
  const result = inspectMigrationHistory([file], [history], [history]);
  expect(result.issues.map((i) => i.code)).toEqual(['HISTORY_GAP']);
  expect(
    inspectMigrationHistory(
      [],
      [{ ...history, checksum: 'tampered' }],
      [history],
    ).issues[0]?.code,
  ).toBe('MISSING_FILE');
  expect(
    inspectMigrationHistory(
      [
        {
          version: history.version,
          name: history.filename,
          compatibleChecksums: new Set(['changed-file']),
        },
      ],
      [history],
      [history],
    ).issues[0]?.code,
  ).toBe('CHECKSUM_MISMATCH');
});
it('reconciles only the pinned earlier migration bytes and version, not unrelated history problems', () => {
  const issue = {
    code: 'HISTORY_GAP',
    version: file.version,
    filename: file.name,
  };
  expect(matchesReviewedGap(issue, file)).toBe(true);
  expect(
    matchesReviewedGap({ ...issue, code: 'CHECKSUM_MISMATCH' }, file),
  ).toBe(false);
  expect(
    matchesReviewedGap(issue, {
      ...file,
      compatibleChecksums: new Set(['modified']),
    }),
  ).toBe(false);
  expect(
    matchesReviewedGap({ ...issue, version: '20261211016800' }, file),
  ).toBe(false);
});
it('requires a verified live column and foreign key, and leaves fresh database histories untouched', async () => {
  const query = vi.fn().mockResolvedValue({ rows: [{ verified: true }] });
  const client = { query } as unknown as Client;
  expect(await verifyReviewedExternal(client, [history], target)).toEqual([
    history,
  ]);
  expect(query).toHaveBeenCalledTimes(1);
  query.mockResolvedValue({ rows: [{ verified: false }] });
  await expect(
    verifyReviewedExternal(client, [history], target),
  ).rejects.toThrow('effect differs');
  query.mockClear();
  expect(await verifyReviewedExternal(client, [], target)).toEqual([]);
  expect(query).not.toHaveBeenCalled();
});
