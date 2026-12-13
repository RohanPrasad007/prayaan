import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { ApiError, asyncRoute, parse } from '../http.js';
import { config } from '../config.js';
import { storage } from '../storage.js';
import { idempotent } from '../idempotency.js';
import { reviewPartyEway } from './party-eway.js';
import { moderatePlatformReview } from './reviews.js';

const router = Router();
const uuid = z.uuid();
const page = z.object({
  offset: z.coerce.number().int().min(0).max(10000).default(0),
  limit: z.coerce.number().int().min(1).max(50).default(25),
});
const sendPage = (rows: unknown[], limit: number, offset: number) => ({
  data: rows.slice(0, limit),
  nextOffset:
    rows.length > limit && offset + limit <= 10000 ? offset + limit : null,
});
const recordTypes = z.enum(['business', 'order', 'consignment', 'trip']);
const tables = {
  business: 'businesses',
  order: 'orders',
  consignment: 'consignments',
  trip: 'trips',
} as const;

router.get(
  '/platform/eway',
  asyncRoute(async (request, response) => {
    const input = parse(
      page.extend({
        status: z
          .enum(['NEEDS_REVIEW', 'EXPIRED', 'REJECTED', 'ALL'])
          .default('NEEDS_REVIEW'),
      }),
      request.query,
    );
    const result = await pool.query(
      `select e.id,e.consignment_id,c.public_ref as consignment_ref,b.name as business_name,e.bill_number,e.status,e.valid_until,e.created_at,
 e.decision_version=d.version and d.applicability='REQUIRED' as current_decision
 from app.eway_bill_records e join app.consignments c on c.id=e.consignment_id
 join app.businesses b on b.id=c.seller_business_id left join app.eway_decisions d on d.consignment_id=c.id
 where ($1='ALL' or ($1='NEEDS_REVIEW' and e.status='PARTY_SUPPLIED' and e.valid_until>now() and e.decision_version=d.version and d.applicability='REQUIRED')
 or ($1='EXPIRED' and e.valid_until<=now()) or ($1='REJECTED' and e.status='REJECTED'))
 order by e.created_at,e.id limit $2 offset $3`,
      [input.status, input.limit + 1, input.offset],
    );
    response.json(sendPage(result.rows, input.limit, input.offset));
  }),
);
router.get(
  '/platform/eway/:billId',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.billId);
    const result = await pool.query(
      `select e.*,c.public_ref as consignment_ref,b.name as business_name,d.version as current_decision_version,d.applicability
 from app.eway_bill_records e join app.consignments c on c.id=e.consignment_id join app.businesses b on b.id=c.seller_business_id
 left join app.eway_decisions d on d.consignment_id=c.id where e.id=$1`,
      [id],
    );
    const row = result.rows[0];
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'E-way record not found');
    const events = await pool.query(
      'select kind,created_at,details from app.eway_events where bill_id=$1 order by created_at desc,id desc limit 25',
      [id],
    );
    let signedReadUrl: string | null = null;
    if (row.status !== 'UPLOAD_PENDING') {
      const signed = await storage(
        config.FLEET_DOCUMENT_BUCKET,
      ).createSignedUrl(row.evidence_path, 300);
      if (!signed.data || signed.error)
        throw new ApiError(503, 'STORAGE_UNAVAILABLE', 'Evidence unavailable');
      signedReadUrl = signed.data.signedUrl;
    }
    const { evidence_path: _privatePath, ...data } = row;
    response.json({
      data: {
        ...data,
        signedReadUrl,
        expiresInSeconds: signedReadUrl ? 300 : null,
        officiallyVerified: false,
        events: events.rows,
      },
    });
  }),
);
router.post(
  '/platform/eway/:consignmentId/:billId/review',
  idempotent('PLATFORM_EWAY_REVIEW'),
  reviewPartyEway,
);

router.get(
  '/platform/ratings',
  asyncRoute(async (request, response) => {
    const input = parse(
      page.extend({
        status: z.enum(['PUBLISHED', 'HIDDEN', 'ALL']).default('PUBLISHED'),
      }),
      request.query,
    );
    const rows = await pool.query(
      `select r.id,r.consignment_id,r.overall,r.comment,r.status,r.version,r.created_at,
 a.name as reviewer_name,b.name as subject_name,c.public_ref as consignment_ref from app.business_reviews r
 join app.businesses a on a.id=r.reviewer_business_id join app.businesses b on b.id=r.subject_business_id
 join app.consignments c on c.id=r.consignment_id where ($1='ALL' or r.status=$1) order by r.created_at,r.id limit $2 offset $3`,
      [input.status, input.limit + 1, input.offset],
    );
    response.json(sendPage(rows.rows, input.limit, input.offset));
  }),
);
router.get(
  '/platform/ratings/:reviewId',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.reviewId);
    const rows = await pool.query(
      `select r.id,r.consignment_id,r.overall,r.communication,r.timeliness,r.comment,r.status,r.version,
 r.created_at,a.name as reviewer_name,b.name as subject_name,c.public_ref as consignment_ref
 from app.business_reviews r join app.businesses a on a.id=r.reviewer_business_id join app.businesses b on b.id=r.subject_business_id
 join app.consignments c on c.id=r.consignment_id where r.id=$1`,
      [id],
    );
    if (!rows.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Rating not found');
    const revisions = await pool.query(
      'select version,status,change_reason,created_at from app.business_review_revisions where review_id=$1 order by version desc limit 25',
      [id],
    );
    response.json({ data: { ...rows.rows[0], revisions: revisions.rows } });
  }),
);
router.post(
  '/platform/ratings/:reviewId/moderation',
  idempotent('PLATFORM_RATING_MODERATION'),
  moderatePlatformReview,
);

router.get(
  '/platform/operations',
  asyncRoute(async (request, response) => {
    const input = parse(
      page.extend({
        type: z.enum(['JOBS', 'OUTBOX']).default('JOBS'),
        status: z.enum(['FAILED', 'PENDING', 'ALL']).default('FAILED'),
      }),
      request.query,
    );
    const rows =
      input.type === 'JOBS'
        ? await pool.query(
            `select id,related_resource_type,related_resource_id,job_status as status,attempt_count as attempts,last_error_code,created_at,updated_at
 from app.integration_jobs where ($1='ALL' or ($1='FAILED' and job_status in ('FAILED','UNAVAILABLE')) or ($1='PENDING' and job_status in ('PENDING','RETRY_WAIT','RUNNING')))
 order by created_at,id limit $2 offset $3`,
            [input.status, input.limit + 1, input.offset],
          )
        : await pool.query(
            `select id,kind,aggregate_id,attempts,created_at,available_at,processed_at,dead_lettered_at,
 case when dead_lettered_at is not null then 'FAILED' when processed_at is null then 'PENDING' else 'PROCESSED' end as status
 from app.outbox_events where ($1='ALL' or ($1='FAILED' and dead_lettered_at is not null) or ($1='PENDING' and processed_at is null and dead_lettered_at is null))
 order by created_at,id limit $2 offset $3`,
            [input.status, input.limit + 1, input.offset],
          );
    response.json({
      ...sendPage(rows.rows, input.limit, input.offset),
      checkedAt: new Date().toISOString(),
    });
  }),
);
router.get(
  '/platform/records',
  asyncRoute(async (request, response) => {
    const input = parse(
      page.extend({ type: recordTypes, q: z.string().trim().min(2).max(100) }),
      request.query,
    );
    const table = tables[input.type],
      label = input.type === 'business' ? 'name' : 'public_ref';
    const rows = await pool.query(
      `select id,public_ref,status,${label} as label from app.${table}
 where position(lower($1) in lower(public_ref))>0 or ${input.type === 'business' ? 'position(lower($1) in lower(name))>0' : 'id::text=$1'}
 order by public_ref,id limit $2 offset $3`,
      [input.q, input.limit + 1, input.offset],
    );
    response.json(sendPage(rows.rows, input.limit, input.offset));
  }),
);
router.get(
  '/platform/records/:type/:id',
  asyncRoute(async (request, response) => {
    const type = parse(recordTypes, request.params.type),
      id = parse(uuid, request.params.id);
    const fields = {
      business: 'id,public_ref,name,kind,status,created_at',
      order: 'id,public_ref,buyer_business_id,status,placed_at',
      consignment:
        'id,public_ref,order_id,seller_business_id,status,created_at',
      trip: 'id,public_ref,owner_business_id,status,created_at',
    }[type];
    const found = await pool.query(
      `select ${fields} from app.${tables[type]} where id=$1`,
      [id],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Record not found');
    const record = found.rows[0];
    const cargoWhere = {
      business:
        'c.seller_business_id=$1 or o.buyer_business_id=$1 or exists(select 1 from app.trip_consignments tc join app.trips t on t.id=tc.trip_id where tc.consignment_id=c.id and t.owner_business_id=$1)',
      order: 'c.order_id=$1',
      consignment: 'c.id=$1',
      trip: 'exists(select 1 from app.trip_consignments tc where tc.trip_id=$1 and tc.consignment_id=c.id)',
    }[type];
    const cargo = await pool.query(
      `select c.id,c.public_ref,c.status,c.order_id,c.seller_business_id,o.buyer_business_id,o.public_ref as order_ref from app.consignments c join app.orders o on o.id=c.order_id where ${cargoWhere} order by c.created_at desc,c.id limit 30`,
      [id],
    );
    const ids = cargo.rows.map((x) => x.id);
    const trips = await pool.query(
      `select distinct t.id,t.public_ref,t.status,t.owner_business_id from app.trips t join app.trip_consignments tc on tc.trip_id=t.id where tc.consignment_id=any($1::uuid[]) order by t.public_ref limit 30`,
      [ids],
    );
    const businessIds = [
      record.buyer_business_id,
      record.owner_business_id,
      ...cargo.rows.flatMap((c) => [c.seller_business_id, c.buyer_business_id]),
      ...trips.rows.map((t) => t.owner_business_id),
    ].filter(Boolean);
    const businesses = await pool.query(
      'select id,public_ref,name,status from app.businesses where id=any($1::uuid[]) order by name limit 30',
      [businessIds],
    );
    const orders = await pool.query(
      'select distinct id,public_ref,status from app.orders where id=any($1::uuid[]) order by public_ref limit 30',
      [cargo.rows.map((c) => c.order_id)],
    );
    const bank = await pool.query(
      'select id,consignment_id,purpose,payment_reference,status,amount_minor,currency from app.direct_bank_instructions where consignment_id=any($1::uuid[]) order by created_at desc limit 30',
      [ids],
    );
    const cases = await pool.query(
      `select 'DISPUTE' as kind,id,title,status from app.order_disputes where order_id=any($1::uuid[])
 union all select 'INCIDENT',id,category,status from app.incidents where trip_id=any($2::uuid[])
 union all select 'SUPPORT',s.id,s.subject,s.status from app.driver_support_requests s join app.drivers d on d.id=s.driver_id where s.trip_id=any($2::uuid[]) or ($3::uuid is not null and d.owner_business_id=$3) limit 30`,
      [
        orders.rows.map((o) => o.id),
        trips.rows.map((t) => t.id),
        type === 'business' ? id : null,
      ],
    );
    const timeline = await pool.query(
      'select trip_id,kind,created_at from app.trip_events where trip_id=any($1::uuid[]) order by created_at desc,id desc limit 50',
      [trips.rows.map((t) => t.id)],
    );
    response.json({
      data: {
        record,
        timeline: timeline.rows,
        businesses: businesses.rows,
        orders: orders.rows,
        consignments: cargo.rows,
        trips: trips.rows,
        bank: bank.rows,
        cases: cases.rows,
        bounded: true,
        settlementVerified: false,
      },
    });
  }),
);
export default router;
