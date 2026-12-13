import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { pool, transaction } from '../db.js';
import { ApiError, type AuthedRequest, asyncRoute, parse } from '../http.js';
import { idempotent } from '../idempotency.js';
import { storage } from '../storage.js';
import { manualDocumentReviewInputSchema } from './platform-documents-schema.js';

const router = Router();
const uuid = z.uuid();
const kind = z.enum(['DRIVER_ASSET', 'VEHICLE_DOCUMENT']);
const reviewList = z.strictObject({
  kind: kind.optional(),
  status: z
    .enum(['ALL', 'NEEDS_REVIEW', 'REJECTED', 'EXPIRED', 'REVIEWED'])
    .default('ALL'),
  limit: z.coerce.number().int().min(1).max(50).default(25),
  offset: z.coerce.number().int().min(0).max(10000).default(0),
});

async function subject(targetKind: z.infer<typeof kind>, id: string) {
  if (targetKind === 'DRIVER_ASSET') {
    const result = await pool.query(
      `select a.id,a.driver_id as subject_id,a.document_type,a.storage_path,a.mime_type,
        a.max_bytes as size_bytes,a.status,a.submitted_at as uploaded_at,a.created_at,
        d.auth_user_id as submitted_by_auth_user_id,d.owner_business_id,
        null::date as valid_until
       from app.driver_kyc_assets a join app.drivers d on d.id=a.driver_id where a.id=$1`,
      [id],
    );
    return result.rows[0];
  }
  const result = await pool.query(
    `select id,vehicle_id as subject_id,document_type,storage_path,mime_type,
      file_size_bytes as size_bytes,status,uploaded_at,created_at,
      uploaded_by_auth_user_id as submitted_by_auth_user_id,owner_business_id,valid_until
     from app.vehicle_documents where id=$1`,
    [id],
  );
  return result.rows[0];
}

router.get(
  '/platform/document-review-queue',
  asyncRoute(async (request, response) => {
    const input = parse(reviewList, request.query);
    const rows = await pool.query(
      `with submissions as (
        select 'DRIVER_ASSET'::text as kind,a.id,a.driver_id as subject_id,
          d.owner_business_id,a.document_type,a.submitted_at as uploaded_at,a.created_at,d.full_name as subject_label,d.public_ref as subject_ref,null::date as valid_until
        from app.driver_kyc_assets a join app.drivers d on d.id=a.driver_id
        where a.status='READY' and a.submitted_at is not null
        union all
        select 'VEHICLE_DOCUMENT',v.id,v.vehicle_id,v.owner_business_id,
          v.document_type,v.uploaded_at,v.created_at,asset.registration_number,asset.public_ref,v.valid_until
        from app.vehicle_documents v join app.vehicles asset on asset.id=v.vehicle_id where v.status='PENDING_REVIEW' and v.uploaded_at is not null
      ) select s.*,b.name as business_name,r.decision as latest_decision,r.created_at as reviewed_at,r.expires_on as review_expires_on
      from submissions s left join app.businesses b on b.id=s.owner_business_id left join lateral (
        select decision,created_at,expires_on from app.manual_document_reviews r
        where (s.kind='DRIVER_ASSET' and r.driver_asset_id=s.id)
          or (s.kind='VEHICLE_DOCUMENT' and r.vehicle_document_id=s.id)
        order by r.created_at desc,r.id desc limit 1
      ) r on true
      where ($1::text is null or s.kind=$1) and ($4='ALL' or ($4='NEEDS_REVIEW' and r.decision is null)
      or ($4='REJECTED' and r.decision in ('REJECTED','SUSPECTED_FORGERY')) or ($4='REVIEWED' and r.decision='MANUALLY_REVIEWED')
      or ($4='EXPIRED' and (r.expires_on < (now() at time zone 'Asia/Kolkata')::date or s.valid_until < (now() at time zone 'Asia/Kolkata')::date)))
      order by s.uploaded_at desc,s.kind,s.id desc limit $2 offset $3`,
      [input.kind ?? null, input.limit + 1, input.offset, input.status],
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: rows.rows.slice(0, input.limit),
      nextOffset:
        rows.rows.length > input.limit && input.offset + input.limit <= 10000
          ? input.offset + input.limit
          : null,
    });
  }),
);

router.get(
  '/platform/document-reviews/:kind/:id',
  asyncRoute(async (request, response) => {
    const targetKind = parse(kind, request.params.kind);
    const id = parse(uuid, request.params.id);
    const row = await subject(targetKind, id);
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Document not found');
    const assessment = await pool.query(
      `select app.document_review_state($1,$2) as state,
        coalesce((select jsonb_agg(r) from (
          select id,decision,checks_performed,reason,expires_on,reviewer_user_id,created_at
          from app.manual_document_reviews
          where ${targetKind === 'DRIVER_ASSET' ? 'driver_asset_id' : 'vehicle_document_id'}=$2
          order by created_at desc,id desc limit 25
        ) r),'[]'::jsonb) as reviews`,
      [targetKind, id],
    );
    let signedReadUrl: string | null = null;
    let previewError: 'STORAGE_UNAVAILABLE' | null = null;
    if (row.uploaded_at) {
      const bucket =
        targetKind === 'DRIVER_ASSET'
          ? config.STORAGE_BUCKET
          : config.FLEET_DOCUMENT_BUCKET;
      try {
        const signed = await storage(bucket).createSignedUrl(
          row.storage_path,
          300,
        );
        if (signed.error || !signed.data) previewError = 'STORAGE_UNAVAILABLE';
        else signedReadUrl = signed.data.signedUrl;
      } catch {
        previewError = 'STORAGE_UNAVAILABLE';
      }
    }
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        kind: targetKind,
        id,
        subjectId: row.subject_id,
        ownerBusinessId: row.owner_business_id,
        documentType: row.document_type,
        status: row.status,
        mimeType: row.mime_type,
        sizeBytes: row.size_bytes,
        uploadedAt: row.uploaded_at,
        submittedByAuthUserId: row.submitted_by_auth_user_id,
        validUntil: row.valid_until,
        signedReadUrl,
        previewError,
        expiresInSeconds: signedReadUrl ? 300 : null,
        reviews: assessment.rows[0].reviews,
        officialVerification: false,
        reviewState: assessment.rows[0]?.state ?? null,
      },
    });
  }),
);

router.post(
  '/platform/document-reviews/:kind/:id',
  idempotent('MANUAL_DOCUMENT_REVIEW'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const targetKind = parse(kind, request.params.kind);
    const id = parse(uuid, request.params.id);
    const input = parse(manualDocumentReviewInputSchema, request.body);
    if (input.decision === 'MANUALLY_REVIEWED' && !input.expiresOn)
      throw new ApiError(
        400,
        'REVIEW_EXPIRY_REQUIRED',
        'Manual review expiry is required',
      );
    if (input.decision !== 'MANUALLY_REVIEWED' && input.expiresOn)
      throw new ApiError(
        400,
        'UNEXPECTED_REVIEW_EXPIRY',
        'Only a passing review has an expiry',
      );
    const submitted = await subject(targetKind, id);
    if (!submitted?.uploaded_at)
      throw new ApiError(
        409,
        'DOCUMENT_NOT_SUBMITTED',
        'Document is not submitted',
      );
    const bucket =
      targetKind === 'DRIVER_ASSET'
        ? config.STORAGE_BUCKET
        : config.FLEET_DOCUMENT_BUCKET;
    const stored = await storage(bucket).info(submitted.storage_path);
    if (
      stored.error ||
      !stored.data ||
      stored.data.contentType !== submitted.mime_type ||
      typeof stored.data.size !== 'number' ||
      stored.data.size <= 0 ||
      (targetKind === 'VEHICLE_DOCUMENT'
        ? stored.data.size !== submitted.size_bytes
        : stored.data.size > submitted.size_bytes)
    )
      throw new ApiError(
        409,
        'DOCUMENT_EVIDENCE_MISSING',
        'Stored evidence is missing or differs from submission',
      );
    const saved = await transaction(async (client) => {
      await client.query(
        'select pg_advisory_xact_lock(hashtextextended($1,0))',
        [`manual-document:${id}`],
      );
      const table =
        targetKind === 'DRIVER_ASSET'
          ? 'driver_kyc_assets'
          : 'vehicle_documents';
      const current = await client.query(
        `select * from app.${table} where id=$1`,
        [id],
      );
      const document = current.rows[0];
      if (!document) throw new ApiError(404, 'NOT_FOUND', 'Document not found');
      if (targetKind === 'DRIVER_ASSET') {
        if (document.status !== 'READY' || !document.submitted_at)
          throw new ApiError(
            409,
            'DOCUMENT_NOT_SUBMITTED',
            'Driver document is not submitted',
          );
        const owner = await client.query(
          'select auth_user_id from app.drivers where id=$1',
          [document.driver_id],
        );
        if (
          !owner.rows[0]?.auth_user_id ||
          owner.rows[0].auth_user_id === actor.userId
        )
          throw new ApiError(
            403,
            'INDEPENDENT_REVIEW_REQUIRED',
            'Submitter cannot review own document',
          );
      } else {
        if (document.status !== 'PENDING_REVIEW' || !document.uploaded_at)
          throw new ApiError(
            409,
            'DOCUMENT_NOT_SUBMITTED',
            'Vehicle document is not submitted',
          );
        if (
          !document.uploaded_by_auth_user_id ||
          document.uploaded_by_auth_user_id === actor.userId
        )
          throw new ApiError(
            403,
            'INDEPENDENT_REVIEW_REQUIRED',
            'Submitter cannot review own document',
          );
      }
      const latest = await client.query(
        `select decision,reviewer_user_id from app.manual_document_reviews
         where ${targetKind === 'DRIVER_ASSET' ? 'driver_asset_id' : 'vehicle_document_id'}=$1
         order by created_at desc,id desc limit 1`,
        [id],
      );
      if (
        latest.rows[0]?.decision === 'SUSPECTED_FORGERY' &&
        latest.rows[0].reviewer_user_id === actor.userId
      )
        throw new ApiError(
          403,
          'INDEPENDENT_RESOLUTION_REQUIRED',
          'Another admin must resolve suspected forgery',
        );
      const dates = await client.query(
        `select (now() at time zone 'Asia/Kolkata')::date::text as today`,
      );
      if (input.expiresOn && input.expiresOn < dates.rows[0].today)
        throw new ApiError(
          409,
          'DOCUMENT_EXPIRED',
          'Passing review cannot already be expired',
        );
      if (
        input.expiresOn &&
        targetKind === 'VEHICLE_DOCUMENT' &&
        document.valid_until &&
        input.expiresOn > String(document.valid_until).slice(0, 10)
      )
        throw new ApiError(
          409,
          'REVIEW_EXCEEDS_DOCUMENT_EXPIRY',
          'Review cannot outlive the document',
        );
      const result = await client.query(
        `insert into app.manual_document_reviews
         (driver_asset_id,vehicle_document_id,decision,checks_performed,reason,expires_on,reviewer_user_id)
         values ($1,$2,$3,$4,$5,$6,$7)
         returning id,decision,checks_performed,reason,expires_on,reviewer_user_id,created_at`,
        [
          targetKind === 'DRIVER_ASSET' ? id : null,
          targetKind === 'VEHICLE_DOCUMENT' ? id : null,
          input.decision,
          input.checksPerformed,
          input.reason,
          input.expiresOn ?? null,
          actor.userId,
        ],
      );
      await client.query(
        `insert into app.platform_audit(actor_user_id,action,target_kind,target_id,reason,request_id)
         values ($1,'MANUAL_DOCUMENT_REVIEW',$2,$3,$4,$5)`,
        [actor.userId, targetKind, id, input.reason, String(request.id)],
      );
      return result.rows[0];
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.status(201).json({
      data: {
        ...saved,
        officialVerification: false,
        notice: 'Human review of submitted evidence only.',
      },
    });
  }),
);

export default router;
