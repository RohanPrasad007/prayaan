type MigrationFile = {
  version: string;
  name: string;
  compatibleChecksums: ReadonlySet<string>;
};
type AppliedMigration = { version: string; filename: string; checksum: string };

/** Diagnose every inconsistency without trusting, adopting or replaying it.
 * Apply still refuses any issue; status can report both orphan history and gaps. */
export function inspectMigrationHistory(
  files: readonly MigrationFile[],
  history: readonly AppliedMigration[],
  verifiedExternalHistory: readonly AppliedMigration[] = [],
) {
  const highestApplied = [...history]
    .map((r) => r.version)
    .sort()
    .at(-1);
  const applied = new Set(history.map((r) => r.version));
  const issues: Array<{
    code: string;
    version: string;
    filename: string;
    message: string;
  }> = [];
  for (const row of history) {
    const file = files.find((f) => f.version === row.version);
    const reviewedExternal =
      !file &&
      verifiedExternalHistory.some(
        (entry) =>
          entry.version === row.version &&
          entry.filename === row.filename &&
          entry.checksum === row.checksum,
      );
    const reason =
      !file && !reviewedExternal
        ? 'MISSING_FILE'
        : file && file.name !== row.filename
          ? 'FILENAME_MISMATCH'
          : file && !file.compatibleChecksums.has(row.checksum)
            ? 'CHECKSUM_MISMATCH'
            : null;
    if (reason)
      issues.push({
        code: reason,
        version: row.version,
        filename: row.filename,
        message: `Migration history mismatch: ${row.version} (${reason})`,
      });
  }
  for (const file of files)
    if (
      highestApplied &&
      file.version < highestApplied &&
      !applied.has(file.version)
    )
      issues.push({
        code: 'HISTORY_GAP',
        version: file.version,
        filename: file.name,
        message: `Migration history has a gap before an applied version: ${file.name}`,
      });
  return { highestApplied, issues };
}
