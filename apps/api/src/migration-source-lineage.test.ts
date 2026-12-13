import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { reviewedSourceChecksums } from './migration-source-lineage.js';

it('accepts prior checksums only for the exact approved normalized source and filename', () => {
  const manifest = JSON.parse(
    readFileSync(
      new URL(
        '../../../infra/database/migration-source-lineage.json',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  expect(Object.keys(manifest.migrations).length).toBe(123);
  for (const entry of Object.values(manifest.migrations) as Array<{
    filename: string;
    priorChecksums: string[];
  }>) {
    const sql = readFileSync(
      new URL(
        `../../../infra/database/migrations/${entry.filename}`,
        import.meta.url,
      ),
      'utf8',
    );
    expect(reviewedSourceChecksums(entry.filename, sql)).toEqual(
      entry.priorChecksums,
    );
    expect(
      reviewedSourceChecksums(
        entry.filename,
        sql.replace(/\r\n/g, '\n').replace(/\n/g, '\r\n'),
      ),
    ).toEqual(entry.priorChecksums);
    expect(() =>
      reviewedSourceChecksums(entry.filename, sql + '\n-- unreviewed edit'),
    ).toThrow('lineage differs');
    expect(() =>
      reviewedSourceChecksums(
        entry.filename.replace('.sql', '_other.sql'),
        sql,
      ),
    ).toThrow('lineage differs');
  }
  expect(
    reviewedSourceChecksums('20990101000000_new.sql', 'select 1;'),
  ).toEqual([]);
});
