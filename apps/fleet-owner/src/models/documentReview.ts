import { z } from 'zod';

export const documentReviewStateSchema = z.strictObject({
  submissionStatus: z.string(),
  isLatestSubmission: z.boolean(),
  manualReview: z
    .strictObject({
      decision: z.enum(['MANUALLY_REVIEWED', 'REJECTED', 'SUSPECTED_FORGERY']),
      reason: z.string(),
      reviewedAt: z.iso.datetime({ offset: true }),
      expiresOn: z.iso.date().nullable(),
      expired: z.boolean(),
    })
    .nullable(),
  entityApproval: z.strictObject({
    status: z.string(),
    documentsCurrent: z.boolean(),
    ready: z.boolean(),
    blockers: z.array(z.string()),
  }),
  officialVerification: z.literal(false),
});

export type DocumentReviewState = z.infer<typeof documentReviewStateSchema>;

/** Select the current submission, never the most favourable historical outcome. */
export function latestDocuments<
  T extends {
    id: string;
    kind: string;
    entityId?: string;
    createdAt: string;
    reviewState?: DocumentReviewState | null;
  },
>(documents: T[]): T[] {
  const latest = new Map<string, T>();
  for (const doc of [...documents].sort(
    (a, b) =>
      b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
  )) {
    if (
      doc.reviewState?.isLatestSubmission === false ||
      latest.has(`${doc.entityId || ''}:${doc.kind}`)
    )
      continue;
    latest.set(`${doc.entityId || ''}:${doc.kind}`, doc);
  }
  return [...latest.values()];
}
