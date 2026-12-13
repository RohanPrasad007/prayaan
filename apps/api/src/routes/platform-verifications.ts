import { Router } from 'express';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import { ApiError, type AuthedRequest, asyncRoute, parse } from '../http.js';
import { idempotent } from '../idempotency.js';
import { config } from '../config.js';
import { storage } from '../storage.js';
import {
  entityVerificationInputSchema,
  verificationKindSchema,
} from './platform-verifications-schema.js';

const router = Router();
type Kind = z.infer<typeof verificationKindSchema>;
type Query = Pick<PoolClient, 'query'>;
const listInput = z.strictObject({
  kind: verificationKindSchema.optional(),
  search: z.string().trim().max(100).default(''),
  status: z.enum(['ALL', 'NEEDS_REVIEW', 'REJECTED']).default('ALL'),
  limit: z.coerce.number().int().min(1).max(50).default(25),
  offset: z.coerce.number().int().min(0).max(10000).default(0),
});
const required = {
  DRIVER: ['AADHAAR_FRONT', 'DRIVING_LICENSE'],
  VEHICLE: [
    'REGISTRATION_CERTIFICATE',
    'FITNESS_CERTIFICATE',
    'INSURANCE_POLICY',
    'POLLUTION_UNDER_CONTROL',
  ],
};

const optional: Record<Kind, string[]> = {
  DRIVER: ['AADHAAR_BACK'],
  VEHICLE: ['NATIONAL_PERMIT'],
};

async function details(
  client: Query,
  kind: Kind,
  id: string,
  actorId: string,
  lock = false,
) {
  const driver = kind === 'DRIVER';
  const found = await client.query(
    `select app.entity_review_feedback($2::text,s.id) as final_decision,s.id,s.owner_business_id,s.public_ref,s.${driver ? 'full_name' : 'registration_number'} as label,
      s.${driver ? 'kyc_status' : 'verification_status'} as verification_status,s.verification_revision,
      ${driver ? 's.auth_user_id,s.status as operational_status,s.kyc_submitted_at,' : 'null::text as auth_user_id,s.status as operational_status,s.archived_at,'}
      b.name as business_name,b.status as business_status
     from app.${driver ? 'drivers' : 'vehicles'} s join app.businesses b on b.id=s.owner_business_id
     where s.id=$1 ${lock ? 'for update of s' : ''}`,
    [id, kind],
  );
  const entity = found.rows[0];
  if (!entity)
    throw new ApiError(404, 'NOT_FOUND', 'Verification subject not found');
  const documents = await client.query(
    `with latest as (
      select distinct on (document_type) id,document_type,status,storage_path,mime_type,
        ${driver ? 'max_bytes as size_bytes,submitted_at as uploaded_at,null::text as valid_until' : 'file_size_bytes as size_bytes,uploaded_at,valid_until::text'},
        ${driver ? 'null::text' : 'uploaded_by_auth_user_id'} as uploaded_by
      from app.${driver ? 'driver_kyc_assets' : 'vehicle_documents'}
      where ${driver ? 'driver_id' : 'vehicle_id'}=$1 and document_type=any($2::text[])
      order by document_type,${driver ? 'coalesce(submitted_at,created_at)' : 'created_at'} desc,id desc
    ) select d.*,r.id as review_id,r.decision,r.expires_on::text as expires_on,
      ((now() at time zone 'Asia/Kolkata')::date)::text as today
    from latest d left join lateral (
      select id,decision,expires_on from app.manual_document_reviews
      where ${driver ? 'driver_asset_id' : 'vehicle_document_id'}=d.id order by created_at desc,id desc limit 1
    ) r on true order by d.document_type`,
    [id, [...required[kind], ...optional[kind]]],
  );
  const blockers: string[] = [];
  const rows = [
    ...required[kind],
    ...optional[kind].filter((type) =>
      documents.rows.some((doc) => doc.document_type === type),
    ),
  ].map((type) => {
    const mandatory = required[kind].includes(type);
    const doc = documents.rows.find((row) => row.document_type === type);
    const uploaded = Boolean(
      doc?.uploaded_at && doc.status === (driver ? 'READY' : 'PENDING_REVIEW'),
    );
    const independent = driver
      ? entity.auth_user_id && entity.auth_user_id !== actorId
      : doc?.uploaded_by && doc.uploaded_by !== actorId;
    const current =
      uploaded &&
      doc.decision === 'MANUALLY_REVIEWED' &&
      doc.expires_on &&
      doc.expires_on >= doc.today &&
      (!doc.valid_until || String(doc.valid_until).slice(0, 10) >= doc.today);
    if (mandatory && !uploaded)
      blockers.push(`${type}: submitted evidence required`);
    else if (mandatory && !current)
      blockers.push(`${type}: current independent manual review required`);
    if (mandatory && uploaded && !independent)
      blockers.push(`${type}: an independent Admin must decide`);
    return {
      documentType: type,
      required: mandatory,
      id: doc?.id ?? null,
      uploaded,
      reviewDecision: doc?.decision ?? null,
      reviewExpiresOn: doc?.expires_on ?? null,
      current: Boolean(current),
      independent: Boolean(independent),
    };
  });
  if (
    entity.business_status !== 'ACTIVE' ||
    (driver
      ? entity.operational_status !== 'ACTIVE' ||
        !entity.auth_user_id ||
        !entity.kyc_submitted_at
      : entity.archived_at)
  )
    blockers.push('Active enrolled subject and business required');
  return {
    entity,
    documents: rows,
    blockers,
    stored: documents.rows.filter((doc) =>
      required[kind].includes(doc.document_type),
    ),
    canApprove: blockers.length === 0,
  };
}
function publicView(kind: Kind, value: Awaited<ReturnType<typeof details>>) {
  const { entity } = value;
  return {
    kind,
    id: entity.id,
    publicRef: entity.public_ref,
    label: entity.label,
    businessName: entity.business_name,
    ownerBusinessId: entity.owner_business_id,
    status: entity.verification_status,
    finalDecision: entity.final_decision ?? null,
    revision: entity.verification_revision,
    documents: value.documents,
    blockers: value.blockers,
    canApprove: value.canApprove,
    officialVerification: false,
  };
}
router.get(
  '/platform/verifications',
  asyncRoute(async (request, response) => {
    const input = parse(listInput, request.query);
    const rows = await pool.query(
      `with subjects as (
      select 'DRIVER'::text as kind,id,public_ref,full_name as label,owner_business_id,kyc_status as status,verification_revision as revision,created_at
      from app.drivers where archived_at is null
      union all select 'VEHICLE',id,public_ref,registration_number,owner_business_id,verification_status,verification_revision,created_at
      from app.vehicles where archived_at is null
    ), page as (
      select s.*,b.name as business_name from subjects s join app.businesses b on b.id=s.owner_business_id
      where ($1::text is null or s.kind=$1) and ($4='ALL' or ($4='REJECTED' and s.status='REJECTED') or ($4='NEEDS_REVIEW' and s.status in ('SUBMITTED','PENDING','MANUAL_REVIEW')))
      and ($5 = '' or strpos(lower(concat_ws(' ',s.label,s.public_ref,b.name)),lower($5)) > 0)
      order by s.created_at desc,s.kind,s.id desc limit $2 offset $3
    ) select p.*,case when p.kind='DRIVER' then 2 else 4 end as required_documents,progress.reviewed_documents,progress.documents
    from page p cross join lateral (
      select count(*) filter(where d.uploaded_at is not null and d.status=case when p.kind='DRIVER' then 'READY' else 'PENDING_REVIEW' end
        and r.decision='MANUALLY_REVIEWED' and r.expires_on >= (now() at time zone 'Asia/Kolkata')::date
        and (d.valid_until is null or d.valid_until >= (now() at time zone 'Asia/Kolkata')::date))::int as reviewed_documents,
        coalesce(jsonb_agg(jsonb_build_object('id',d.id,'documentType',d.document_type,
          'uploaded',d.uploaded_at is not null and d.status=case when p.kind='DRIVER' then 'READY' else 'PENDING_REVIEW' end,
          'reviewDecision',r.decision,'current',coalesce(d.uploaded_at is not null and d.status=case when p.kind='DRIVER' then 'READY' else 'PENDING_REVIEW' end
            and r.decision='MANUALLY_REVIEWED' and r.expires_on >= (now() at time zone 'Asia/Kolkata')::date
            and (d.valid_until is null or d.valid_until >= (now() at time zone 'Asia/Kolkata')::date),false)) order by d.document_type),'[]'::jsonb) as documents
      from (
        select distinct on(document_type) * from (
          select id,document_type,status,submitted_at as uploaded_at,null::date as valid_until,coalesce(submitted_at,created_at) as ordering
          from app.driver_kyc_assets where p.kind='DRIVER' and driver_id=p.id and document_type in ('AADHAAR_FRONT','DRIVING_LICENSE')
          union all select id,document_type,status,uploaded_at,valid_until,created_at
          from app.vehicle_documents where p.kind='VEHICLE' and vehicle_id=p.id and document_type in ('REGISTRATION_CERTIFICATE','FITNESS_CERTIFICATE','INSURANCE_POLICY','POLLUTION_UNDER_CONTROL')
        ) submissions order by document_type,ordering desc,id desc
      ) d left join lateral (
        select decision,expires_on from app.manual_document_reviews where (p.kind='DRIVER' and driver_asset_id=d.id) or (p.kind='VEHICLE' and vehicle_document_id=d.id)
        order by created_at desc,id desc limit 1
      ) r on true
    ) progress order by p.created_at desc,p.kind,p.id desc`,
      [
        input.kind ?? null,
        input.limit + 1,
        input.offset,
        input.status,
        input.search,
      ],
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
  '/platform/verifications/:kind/:id',
  asyncRoute(async (request, response) => {
    const kind = parse(verificationKindSchema, request.params.kind),
      id = parse(z.uuid(), request.params.id);
    const value = await details(
      pool,
      kind,
      id,
      (request as AuthedRequest).actor.userId,
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: publicView(kind, value) });
  }),
);
router.post(
  '/platform/verifications/:kind/:id',
  (request, _response, next) => {
    try {
      parse(z.uuid(), request.header('Idempotency-Key'));
      next();
    } catch (error) {
      next(error);
    }
  },
  idempotent('PLATFORM_ENTITY_VERIFICATION'),
  asyncRoute(async (request, response) => {
    const kind = parse(verificationKindSchema, request.params.kind),
      id = parse(z.uuid(), request.params.id);
    const input = parse(entityVerificationInputSchema, request.body),
      actor = (request as AuthedRequest).actor;
    if (input.decision === 'APPROVE') {
      const preliminary = await details(pool, kind, id, actor.userId);
      if (!preliminary.canApprove)
        throw new ApiError(
          409,
          'VERIFICATION_DOCUMENTS_REQUIRED',
          'Complete all current independent document reviews before approval',
        );
      for (const doc of preliminary.stored) {
        const found = await storage(
          kind === 'DRIVER'
            ? config.STORAGE_BUCKET
            : config.FLEET_DOCUMENT_BUCKET,
        ).info(doc.storage_path);
        if (
          found.error ||
          !found.data ||
          found.data.contentType !== doc.mime_type ||
          typeof found.data.size !== 'number' ||
          found.data.size <= 0 ||
          (kind === 'DRIVER'
            ? found.data.size > doc.size_bytes
            : found.data.size !== doc.size_bytes)
        )
          throw new ApiError(
            409,
            'DOCUMENT_EVIDENCE_MISSING',
            'Stored evidence is missing or differs from submission',
          );
      }
    }
    const result = await transaction(async (client) => {
      const value = await details(client, kind, id, actor.userId, true);
      if (value.entity.verification_revision !== input.expectedRevision)
        throw new ApiError(
          409,
          'VERIFICATION_CHANGED',
          'Subject or evidence changed. Reload before deciding.',
        );
      if (input.decision === 'APPROVE' && !value.canApprove)
        throw new ApiError(
          409,
          'VERIFICATION_DOCUMENTS_REQUIRED',
          'Current independent document reviews are required',
        );
      if (
        value.entity.auth_user_id === actor.userId ||
        value.stored.some((doc) => doc.uploaded_by === actor.userId)
      )
        throw new ApiError(
          403,
          'INDEPENDENT_REVIEW_REQUIRED',
          'Another Admin must decide their own submission',
        );
      const status =
        input.decision === 'REJECT'
          ? 'REJECTED'
          : kind === 'DRIVER'
            ? 'APPROVED'
            : 'VERIFIED';
      const saved = await client.query(
        `update app.${kind === 'DRIVER' ? 'drivers' : 'vehicles'} set ${kind === 'DRIVER' ? 'kyc_status' : 'verification_status'}=$2,verification_revision=verification_revision+1 where id=$1 returning id,verification_revision`,
        [id, status],
      );
      if (!saved.rows[0])
        throw new ApiError(
          403,
          'PLATFORM_ACCESS_REQUIRED',
          'Platform staff update permission required',
        );
      const audit = await client.query(
        `insert into app.platform_audit(actor_user_id,action,target_kind,target_id,reason,request_id,idempotency_key) values($1,$2,$3,$4,$5,$6,$7) returning id`,
        [
          actor.userId,
          `ENTITY_VERIFICATION_${input.decision}`,
          kind,
          id,
          input.reason,
          String(request.id),
          request.header('Idempotency-Key'),
        ],
      );
      return {
        kind,
        id,
        status,
        revision: saved.rows[0].verification_revision,
        auditId: audit.rows[0].id,
        officialVerification: false,
      };
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: result });
  }),
);
export default router;
