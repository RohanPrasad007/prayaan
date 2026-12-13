import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import { actorContext, adminPool, authPool, pool, transaction } from './db.js';
import { config } from './config.js';
import { finalizeDeliveryPin } from './delivery-pin-receipt.js';

export const receiptReviewSchema = z
  .object({
    actorUserId: z.string().min(1),
    excludeConsignmentIds: z.array(z.uuid()),
    reviews: z
      .array(
        z
          .object({
            tripId: z.uuid(),
            consignmentId: z.uuid(),
            handoffId: z.uuid(),
            expectedTripVersion: z.number().int().positive(),
            expectedCargoVersion: z.number().int().positive(),
            expectedEvidenceId: z.uuid(),
            reason: z.string().trim().min(20),
            reviewEvidence: z.string().trim().min(10),
            reviewed: z.literal(true),
            disputed: z.literal(false),
          })
          .strict(),
      )
      .min(1)
      .max(50),
  })
  .strict();
export function reconciliationExclusion(
  row: { destination_city?: string | null; open_exceptions?: number },
  excluded: boolean,
) {
  if (excluded) return 'EXPLICITLY_EXCLUDED';
  if (/changodar/i.test(row.destination_city ?? ''))
    return 'REPORTED_DESTINATION_REVIEW';
  if (Number(row.open_exceptions) > 0) return 'OPEN_TRIP_EXCEPTION';
  return null;
}
async function candidates(ids: string[] | null = null) {
  return (
    await adminPool.query(
      `select h.id as handoff_id,h.trip_id,c.id as consignment_id,t.public_ref as trip_ref,c.public_ref as consignment_ref,
   t.version as trip_version,c.version as cargo_version,c.status as cargo_status,t.status as trip_status,
   c.destination->>'city' as destination_city,h.consumed_at as pin_verified_at,h.verified_evidence_id as evidence_id,
   h.verified_by_driver_id as driver_id,
   (select count(*)::int from app.trip_exceptions e where e.trip_id=t.id and e.status='OPEN') as open_exceptions
   from app.delivery_handoff_codes h join app.trips t on t.id=h.trip_id join app.trip_consignments tc on tc.trip_id=t.id
    and(tc.consignment_id=h.consignment_id or(h.consignment_id is null and (select count(*) from app.trip_consignments where trip_id=t.id)=1))
   join app.consignments c on c.id=tc.consignment_id
   where h.consumed_at is not null and h.revoked_at is null and
    (($1::uuid[] is null and c.status='DELIVERY_PENDING_CONFIRMATION') or h.id=any($1::uuid[]))
   order by h.consumed_at,h.id`,
      [ids],
    )
  ).rows;
}
/** Dry-run by default. Explicit reviews use a guarded runtime function, never
 * direct status/payment overwrites or a blanket bulk reconciliation. */
export async function runReceiptReconciliation(args: string[]) {
  const target = new URL(config.DATABASE_URL);
  if (
    target.hostname.endsWith('.supabase.com') ||
    target.hostname.endsWith('.supabase.co')
  ) {
    if (
      config.VT_SUPABASE_PROJECT_REF !== 'aqziacloliklfqxvtzjj' ||
      (!decodeURIComponent(target.username).includes('aqziacloliklfqxvtzjj') &&
        target.hostname !== 'db.aqziacloliklfqxvtzjj.supabase.co')
    )
      throw Error('Canonical VT database required');
  } else if (!['localhost', '127.0.0.1'].includes(target.hostname))
    throw Error('Use canonical VT or an isolated loopback database');
  const apply = args.includes('--apply'),
    reviewIndex = args.indexOf('--reviews'),
    reportIndex = args.indexOf('--report');
  if (apply && reviewIndex < 0)
    throw Error(
      '--apply requires an explicit reviewed manifest; no automatic historical completion',
    );
  const reviewFile = reviewIndex >= 0 ? args[reviewIndex + 1] : undefined,
    reportFile = reportIndex >= 0 ? args[reportIndex + 1] : undefined;
  if ((reviewIndex >= 0 && !reviewFile) || (reportIndex >= 0 && !reportFile))
    throw Error('A review/report file path is required');
  const manifest = reviewFile
    ? receiptReviewSchema.parse(JSON.parse(await readFile(reviewFile, 'utf8')))
    : null;
  const rows = await candidates(
    apply ? manifest!.reviews.map((r) => r.handoffId) : null,
  );
  const report = {
    mode: apply ? 'REVIEWED_APPLY' : 'DRY_RUN',
    project: 'vt-staging / tester / akshaytester5280@gmail.com',
    generatedAt: new Date().toISOString(),
    records: rows.map((row) => ({
      ...row,
      automaticCompletionAllowed: false,
      exclusion:
        reconciliationExclusion(
          row,
          manifest?.excludeConsignmentIds.includes(row.consignment_id) ?? false,
        ) ?? 'EXCLUDED_UNTIL_EXPLICIT_REVIEW',
    })),
    results: [] as unknown[],
  };
  if (apply) {
    for (const review of manifest!.reviews) {
      const row = rows.find(
        (r) =>
          r.handoff_id === review.handoffId &&
          r.trip_id === review.tripId &&
          r.consignment_id === review.consignmentId,
      );
      if (!row) throw Error('Reviewed exact receipt is not available');
      const exclusion = reconciliationExclusion(
        row,
        manifest!.excludeConsignmentIds.includes(review.consignmentId),
      );
      if (exclusion)
        throw Error(
          `Receipt excluded: ${exclusion}. Resolve the separate record-level investigation first.`,
        );
    }
    report.results = await actorContext.run(manifest!.actorUserId, () =>
      transaction(async (q) => {
        const results = [];
        for (const review of [...manifest!.reviews].sort(
          (a, b) =>
            a.tripId.localeCompare(b.tripId) ||
            a.consignmentId.localeCompare(b.consignmentId),
        )) {
          results.push(
            await finalizeDeliveryPin(
              q,
              review.tripId,
              review.consignmentId,
              review.handoffId,
              review,
            ),
          );
        }
        return results;
      }),
    );
  }
  if (reportFile)
    await writeFile(reportFile, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(
    JSON.stringify({
      mode: report.mode,
      candidates: rows.length,
      applied: report.results.length,
      excluded: report.records.filter(
        (r) => r.exclusion !== 'EXCLUDED_UNTIL_EXPLICIT_REVIEW',
      ).length,
    }),
  );
  return report;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  runReceiptReconciliation(process.argv.slice(2))
    .catch(() => {
      console.error(
        'Receipt reconciliation stopped. Verify the explicit review, exclusions and current server facts; no bulk status overwrite was used.',
      );
      process.exitCode = 1;
    })
    .finally(async () => {
      await Promise.all([adminPool.end(), authPool.end(), pool.end()]);
    });
}
