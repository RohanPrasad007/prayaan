export function entityQueueProgress(row: {
  required_documents?: number;
  reviewed_documents?: number;
  documents?: {
    uploaded: boolean;
    current: boolean;
    reviewDecision: string | null;
  }[];
}) {
  const required = row.required_documents,
    reviewed = row.reviewed_documents;
  const known =
    typeof required === 'number' &&
    Number.isSafeInteger(required) &&
    required > 0 &&
    typeof reviewed === 'number' &&
    Number.isSafeInteger(reviewed) &&
    reviewed >= 0 &&
    reviewed <= required;
  // Counts are the server projection. Supplied document states must not contradict readiness.
  const current =
    !row.documents ||
    (row.documents.length === required &&
      row.documents.every(
        (d) =>
          d.uploaded && d.current && d.reviewDecision === 'MANUALLY_REVIEWED',
      ));
  return {
    known,
    ready: known && reviewed === required && current,
    inconsistent: known && reviewed === required && !current,
  };
}
