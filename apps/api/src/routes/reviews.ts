import { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from '../http.js';
import {
  createReviewSchema,
  editReviewSchema,
  moderateReviewSchema,
} from './reviews-schema.js';

const router = Router();
const uuid = z.uuid();

type ReviewRow = {
  id: string;
  consignment_id: string;
  reviewer_business_id: string;
  subject_business_id: string;
  overall: number;
  communication: number;
  timeliness: number;
  comment: string | null;
  status: string;
  version: number;
  created_at: Date;
  updated_at: Date;
};
const display = (row: ReviewRow) => ({
  id: row.id,
  consignmentId: row.consignment_id,
  reviewerBusinessId: row.reviewer_business_id,
  subjectBusinessId: row.subject_business_id,
  overall: row.overall,
  communication: row.communication,
  timeliness: row.timeliness,
  comment: row.comment,
  status: row.status,
  version: row.version,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

async function participatingBusinesses(
  client: { query: typeof pool.query },
  consignmentId: string,
) {
  const result = await client.query<{
    status: string;
    buyer_business_id: string;
    seller_business_id: string;
    fleet_business_id: string | null;
  }>(
    `select c.status,o.buyer_business_id,c.seller_business_id,t.owner_business_id as fleet_business_id
     from app.consignments c join app.orders o on o.id=c.order_id
     left join app.trip_consignments tc on tc.consignment_id=c.id
     left join app.trips t on t.id=tc.trip_id and t.status='DELIVERED'
     where c.id=$1`,
    [consignmentId],
  );
  if (!result.rows.length)
    throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
  if (result.rows[0]!.status !== 'DELIVERED') {
    throw new ApiError(
      409,
      'REVIEW_NOT_ELIGIBLE',
      'A completed consignment is required',
    );
  }
  return new Set(
    result.rows.flatMap((row) =>
      [
        row.buyer_business_id,
        row.seller_business_id,
        row.fleet_business_id,
      ].filter((id): id is string => Boolean(id)),
    ),
  );
}

router.get(
  '/consignments/:consignmentId/review-eligibility',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const consignmentId = parse(uuid, request.params.consignmentId);
    const reviewerBusinessId = parse(uuid, request.query.reviewerBusinessId);
    await requireBusiness(actor, reviewerBusinessId, undefined, true);
    const parties = await participatingBusinesses(pool, consignmentId);
    if (!parties.has(reviewerBusinessId))
      throw new ApiError(404, 'NOT_FOUND', 'Completed transaction not found');
    const targets = await pool.query<{
      id: string;
      name: string;
      review_id: string | null;
    }>(
      `select b.id,b.name,r.id as review_id from app.businesses b
     left join app.business_reviews r on r.consignment_id=$1 and r.reviewer_business_id=$2 and r.subject_business_id=b.id
     where b.id=any($3::uuid[]) and b.id<>$2 order by b.name,b.id`,
      [consignmentId, reviewerBusinessId, [...parties]],
    );
    // The owner needs its own authoritative record even when moderation hides
    // that record from the public profile. Never return another reviewer's draft.
    const own = await pool.query<ReviewRow>(
      'select * from app.business_reviews where consignment_id=$1 and reviewer_business_id=$2',
      [consignmentId, reviewerBusinessId],
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        consignmentId,
        reviewerBusinessId,
        targets: targets.rows.map((t) => {
          const review = own.rows.find(
            (row) => row.subject_business_id === t.id,
          );
          return {
            businessId: t.id,
            businessName: t.name,
            alreadyReviewed: !!t.review_id,
            existingReview: review ? display(review) : null,
            canEdit: Boolean(
              review &&
              review.status === 'PUBLISHED' &&
              Date.now() - new Date(review.created_at).getTime() <=
                14 * 86_400_000,
            ),
          };
        }),
      },
    });
  }),
);

router.post(
  '/reviews',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(createReviewSchema, request.body);
    if (input.reviewerBusinessId === input.subjectBusinessId) {
      throw new ApiError(400, 'SELF_REVIEW', 'A business cannot review itself');
    }
    await requireBusiness(actor, input.reviewerBusinessId, undefined, true);
    const outcome = await transaction(async (client) => {
      const participants = await participatingBusinesses(
        client,
        input.consignmentId,
      );
      if (
        !participants.has(input.reviewerBusinessId) ||
        !participants.has(input.subjectBusinessId)
      ) {
        throw new ApiError(
          404,
          'NOT_FOUND',
          'Completed transaction between these businesses not found',
        );
      }
      const inserted = await client.query<ReviewRow>(
        `insert into app.business_reviews
        (consignment_id,reviewer_business_id,subject_business_id,overall,communication,timeliness,comment,created_by)
       values ($1,$2,$3,$4,$5,$6,$7,$8)
       on conflict (consignment_id,reviewer_business_id,subject_business_id) do nothing
       returning *`,
        [
          input.consignmentId,
          input.reviewerBusinessId,
          input.subjectBusinessId,
          input.overall,
          input.communication,
          input.timeliness,
          input.comment ?? null,
          actor.userId,
        ],
      );
      const created = inserted.rows[0];
      if (created) {
        await client.query(
          `insert into app.business_review_revisions
          (review_id,version,overall,communication,timeliness,comment,status,changed_by,change_reason)
         values ($1,1,$2,$3,$4,$5,'PUBLISHED',$6,'SUBMITTED')`,
          [
            created.id,
            created.overall,
            created.communication,
            created.timeliness,
            created.comment,
            actor.userId,
          ],
        );
        return { row: created, created: true };
      }
      const existing = await client.query<ReviewRow>(
        `select * from app.business_reviews where consignment_id=$1
       and reviewer_business_id=$2 and subject_business_id=$3`,
        [
          input.consignmentId,
          input.reviewerBusinessId,
          input.subjectBusinessId,
        ],
      );
      const row = existing.rows[0];
      if (
        !row ||
        row.overall !== input.overall ||
        row.communication !== input.communication ||
        row.timeliness !== input.timeliness ||
        row.comment !== (input.comment ?? null)
      ) {
        throw new ApiError(
          409,
          'REVIEW_ALREADY_EXISTS',
          'Use the edit endpoint to change a review',
        );
      }
      return { row, created: false };
    });
    response.setHeader('Cache-Control', 'no-store');
    response
      .status(outcome.created ? 201 : 200)
      .json({ data: display(outcome.row), replayed: !outcome.created });
  }),
);

router.patch(
  '/reviews/:reviewId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const reviewId = parse(uuid, request.params.reviewId);
    const input = parse(editReviewSchema, request.body);
    const owner = await pool.query<ReviewRow>(
      'select * from app.business_reviews where id=$1',
      [reviewId],
    );
    if (!owner.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Review not found');
    await requireBusiness(
      actor,
      owner.rows[0].reviewer_business_id,
      undefined,
      true,
    );
    const edited = await transaction(async (client) => {
      const locked = await client.query<ReviewRow>(
        'select * from app.business_reviews where id=$1 for update',
        [reviewId],
      );
      const current = locked.rows[0];
      if (!current) throw new ApiError(404, 'NOT_FOUND', 'Review not found');
      if (
        current.status !== 'PUBLISHED' ||
        Date.now() - new Date(current.created_at).getTime() > 14 * 86_400_000
      ) {
        throw new ApiError(
          409,
          'REVIEW_EDIT_CLOSED',
          'Review edits close after 14 days or moderation',
        );
      }
      if (current.version !== input.expectedVersion) {
        throw new ApiError(
          409,
          'REVIEW_VERSION_CONFLICT',
          'Review changed; reload before editing',
        );
      }
      const updated = await client.query<ReviewRow>(
        `update app.business_reviews set overall=$2,communication=$3,timeliness=$4,comment=$5,
         version=version+1,updated_at=now() where id=$1 returning *`,
        [
          reviewId,
          input.overall,
          input.communication,
          input.timeliness,
          input.comment ?? null,
        ],
      );
      const row = updated.rows[0]!;
      await client.query(
        `insert into app.business_review_revisions
        (review_id,version,overall,communication,timeliness,comment,status,changed_by,change_reason)
       values ($1,$2,$3,$4,$5,$6,$7,$8,'EDITED')`,
        [
          reviewId,
          row.version,
          row.overall,
          row.communication,
          row.timeliness,
          row.comment,
          row.status,
          actor.userId,
        ],
      );
      return row;
    });
    response.setHeader('Cache-Control', 'no-store');
    response.json({ data: display(edited) });
  }),
);

export const moderatePlatformReview = asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const reviewId = parse(uuid, request.params.reviewId);
  const input = parse(moderateReviewSchema, request.body);
  const role = await pool.query<{ role: string | null }>(
    'select app.platform_role() as role',
  );
  if (!role.rows[0]?.role)
    throw new ApiError(
      403,
      'PLATFORM_ACCESS_REQUIRED',
      'Platform admin required',
    );
  const updated = await transaction(async (client) => {
    const locked = await client.query<ReviewRow>(
      'select * from app.business_reviews where id=$1 for update',
      [reviewId],
    );
    const current = locked.rows[0];
    if (!current) throw new ApiError(404, 'NOT_FOUND', 'Review not found');
    if (current.version !== input.expectedVersion) {
      throw new ApiError(
        409,
        'REVIEW_VERSION_CONFLICT',
        'Review changed; reload before moderation',
      );
    }
    const changed = await client.query<ReviewRow>(
      `update app.business_reviews set status=$2,moderated_by=$3,moderation_reason=$4,
         version=version+1,updated_at=now() where id=$1 returning *`,
      [reviewId, input.status, actor.userId, input.reason],
    );
    const row = changed.rows[0]!;
    await client.query(
      `insert into app.business_review_revisions
        (review_id,version,overall,communication,timeliness,comment,status,changed_by,change_reason)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        reviewId,
        row.version,
        row.overall,
        row.communication,
        row.timeliness,
        row.comment,
        row.status,
        actor.userId,
        input.reason,
      ],
    );
    return row;
  });
  response.setHeader('Cache-Control', 'no-store');
  response.json({ data: display(updated) });
});

router.patch('/reviews/:reviewId/moderation', moderatePlatformReview);

router.get(
  '/reviews/:reviewId/revisions',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const reviewId = parse(uuid, request.params.reviewId);
    const review = await pool.query<ReviewRow>(
      'select * from app.business_reviews where id=$1',
      [reviewId],
    );
    const row = review.rows[0];
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Review not found');
    const role = await pool.query<{ role: string | null }>(
      'select app.platform_role() as role',
    );
    if (!role.rows[0]?.role) {
      try {
        await requireBusiness(actor, row.reviewer_business_id);
      } catch {
        await requireBusiness(actor, row.subject_business_id);
      }
    }
    const revisions = await pool.query(
      `select version,overall,communication,timeliness,comment,status,changed_by,change_reason,created_at
     from app.business_review_revisions where review_id=$1 order by version`,
      [reviewId],
    );
    response.setHeader('Cache-Control', 'no-store');
    response.json({ data: revisions.rows });
  }),
);

router.get(
  '/businesses/:businessId/reviews',
  asyncRoute(async (request, response) => {
    const businessId = parse(uuid, request.params.businessId);
    const paging = parse(
      z.object({
        offset: z.coerce.number().int().min(0).max(10000).default(0),
        limit: z.coerce.number().int().min(1).max(50).default(20),
      }),
      request.query,
    );
    const business = await pool.query(
      'select 1 from app.businesses where id=$1 and status=$2',
      [businessId, 'ACTIVE'],
    );
    if (!business.rowCount)
      throw new ApiError(404, 'NOT_FOUND', 'Business not found');
    const [list, metrics] = await Promise.all([
      pool.query<ReviewRow>(
        `select * from app.business_reviews where subject_business_id=$1 and status='PUBLISHED'
       order by created_at desc,id desc offset $2 limit $3`,
        [businessId, paging.offset, paging.limit],
      ),
      pool.query<{
        sample_count: number;
        overall_mean: string | null;
        communication_mean: string | null;
        timeliness_mean: string | null;
      }>(
        `select count(*)::int as sample_count,round(avg(overall)::numeric,2)::text as overall_mean,
         round(avg(communication)::numeric,2)::text as communication_mean,
         round(avg(timeliness)::numeric,2)::text as timeliness_mean
       from app.business_reviews where subject_business_id=$1 and status='PUBLISHED'`,
        [businessId],
      ),
    ]);
    const summary = metrics.rows[0]!;
    response.setHeader('Cache-Control', 'no-store');
    response.json({
      data: list.rows.map(display),
      offset: paging.offset,
      limit: paging.limit,
      metrics: {
        sampleCount: summary.sample_count,
        overallMean: summary.overall_mean,
        communicationMean: summary.communication_mean,
        timelinessMean: summary.timeliness_mean,
        status:
          summary.sample_count === 0
            ? 'NO_RATINGS'
            : summary.sample_count < 5
              ? 'LIMITED_SAMPLE'
              : 'OBSERVED',
        notice:
          'Verified completed-consignment reviews only; unrated transactions are not treated as positive ratings.',
      },
    });
  }),
);

export default router;
