import { documentReviewStateSchema } from './document-review-state-schema.js';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  queryBusinessId,
  requireBusiness,
} from '../http.js';
import { storage } from '../storage.js';

const router = Router();
const uuid = z.uuid();
const types = z.enum([
  'REGISTRATION_CERTIFICATE',
  'FITNESS_CERTIFICATE',
  'INSURANCE_POLICY',
  'POLLUTION_UNDER_CONTROL',
  'NATIONAL_PERMIT',
]);
const mime = z.enum(['application/pdf', 'image/jpeg', 'image/png']);
const extension = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
} as const;
const uploadInput = z.object({
  documentType: types,
  fileName: z
    .string()
    .trim()
    .min(1)
    .max(180)
    .regex(/^[^\\/\u0000-\u001f]+$/),
  mimeType: mime,
  sizeBytes: z.number().int().positive().max(10_485_760),
  documentNumber: z.string().trim().min(2).max(80).optional(),
  validUntil: z.iso.date().optional(),
});

function display(row: Record<string, unknown>) {
  const reviewState = row.review_state
    ? documentReviewStateSchema.parse(row.review_state)
    : null;
  return {
    id: row.id,
    entityId: row.vehicle_id,
    entityType: 'VEHICLE',
    kind: row.document_type,
    documentNumber: row.document_number,
    fileName: row.file_name,
    mimeType: row.mime_type,
    fileSizeBytes: row.file_size_bytes,
    storagePath: row.storage_path,
    verificationStatus: row.status,
    reviewState,
    status: row.status,
    rejectionReason:
      reviewState?.manualReview &&
      reviewState.manualReview.decision !== 'MANUALLY_REVIEWED'
        ? reviewState.manualReview.reason
        : (row.rejection_reason ?? null),
    validUntil: row.valid_until,
    uploadedAt: row.uploaded_at,
    verifiedAt: row.reviewed_at,
    reviewedByAuthUserId: null,
    createdAt: row.created_at,
    simulated: false,
    official: false,
  };
}

const documentStorage = () => storage(config.FLEET_DOCUMENT_BUCKET);

router.get(
  '/documents',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = queryBusinessId(request);
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR');
    const query = parse(
      z.object({
        vehicleId: uuid.optional(),
        entityType: z.enum(['vehicle', 'VEHICLE']).optional(),
      }),
      request.query,
    );
    const result = await pool.query(
      `select d.*,app.document_review_state('VEHICLE_DOCUMENT',d.id) as review_state from app.vehicle_documents d where owner_business_id=$1
      and ($2::uuid is null or vehicle_id=$2)
      order by created_at desc,id desc limit 200`,
      [businessId, query.vehicleId ?? null],
    );
    response.setHeader('Cache-Control', 'no-store');
    response.json({ data: result.rows.map(display) });
  }),
);

router.get(
  '/documents/:documentId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.documentId);
    const found = await pool.query(
      "select d.*,app.document_review_state('VEHICLE_DOCUMENT',d.id) as review_state from app.vehicle_documents d where id=$1",
      [id],
    );
    const doc = found.rows[0];
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Document not found');
    await requireBusiness(actor, doc.owner_business_id, 'FLEET_OPERATOR');
    response.setHeader('Cache-Control', 'no-store');
    response.json({ data: display(doc) });
  }),
);

router.post(
  '/vehicles/:vehicleId/document-upload-intents',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const vehicleId = parse(uuid, request.params.vehicleId);
    const input = parse(uploadInput, request.body);
    if (
      input.documentType !== 'REGISTRATION_CERTIFICATE' &&
      !input.validUntil
    ) {
      throw new ApiError(
        400,
        'VALID_UNTIL_REQUIRED',
        'Certificate or policy expiry date is required',
      );
    }
    const vehicle = await pool.query(
      'select owner_business_id from app.vehicles where id=$1 and archived_at is null',
      [vehicleId],
    );
    if (!vehicle.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Vehicle not found');
    const businessId = vehicle.rows[0].owner_business_id as string;
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR');
    const path = `documents/vehicles/${vehicleId}/${crypto.randomUUID()}.${extension[input.mimeType]}`;
    const signed = await documentStorage().createSignedUploadUrl(path);
    if (signed.error || !signed.data)
      throw new ApiError(
        503,
        'STORAGE_UNAVAILABLE',
        'Could not create document upload URL',
      );
    const documentId = await transaction(async (client) => {
      const current = await client.query(
        'select 1 from app.vehicles where id=$1 and owner_business_id=$2 and archived_at is null for update',
        [vehicleId, businessId],
      );
      if (!current.rowCount)
        throw new ApiError(404, 'NOT_FOUND', 'Vehicle not found');
      const created = await client.query(
        `insert into app.vehicle_documents (vehicle_id,owner_business_id,document_type,document_number,
         file_name,storage_path,mime_type,file_size_bytes,valid_until,uploaded_by_auth_user_id)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id`,
        [
          vehicleId,
          businessId,
          input.documentType,
          input.documentNumber ?? null,
          input.fileName,
          path,
          input.mimeType,
          input.sizeBytes,
          input.validUntil ?? null,
          actor.userId,
        ],
      );
      await client.query(
        `update app.vehicles set verification_status='PENDING'
       where id=$1`,
        [vehicleId],
      );
      return created.rows[0].id as string;
    });
    response.status(201).json({
      data: {
        documentId,
        storagePath: path,
        signedUploadUrl: signed.data.signedUrl,
        token: signed.data.token,
        bucket: config.FLEET_DOCUMENT_BUCKET,
        status: 'UPLOAD_PENDING',
        simulated: true,
      },
    });
  }),
);

router.post(
  '/documents/:documentId/complete',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.documentId);
    const found = await pool.query(
      'select * from app.vehicle_documents where id=$1',
      [id],
    );
    const doc = found.rows[0];
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Document not found');
    await requireBusiness(actor, doc.owner_business_id, 'FLEET_OPERATOR');
    if (doc.status !== 'UPLOAD_PENDING')
      throw new ApiError(
        409,
        'DOCUMENT_NOT_PENDING',
        'Upload intent has already been completed',
      );
    let info = await documentStorage().info(doc.storage_path);
    for (const delay of [250, 500, 1000, 2000] as const) {
      if (info.data || String(info.error?.statusCode) !== '404') break;
      await new Promise((resolve) => setTimeout(resolve, delay));
      info = await documentStorage().info(doc.storage_path);
    }
    if (info.error || !info.data) {
      if (String(info.error?.statusCode) === '404')
        throw new ApiError(
          409,
          'UPLOAD_INCOMPLETE',
          'Upload not found; retry shortly',
        );
      throw new ApiError(
        503,
        'STORAGE_UNAVAILABLE',
        'Could not inspect uploaded document',
      );
    }
    if (
      info.data.size !== doc.file_size_bytes ||
      info.data.contentType !== doc.mime_type
    ) {
      throw new ApiError(
        400,
        'INVALID_DOCUMENT_FILE',
        'Uploaded file type or size differs from the upload intent',
      );
    }
    const completed = await transaction(async (client) => {
      const locked = await client.query(
        'select * from app.vehicle_documents where id=$1 for update',
        [id],
      );
      if (!locked.rows[0] || locked.rows[0].status !== 'UPLOAD_PENDING') {
        throw new ApiError(
          409,
          'DOCUMENT_NOT_PENDING',
          'Upload intent has already been completed',
        );
      }
      const updated = await client.query(
        `update app.vehicle_documents set status='PENDING_REVIEW',uploaded_at=now() where id=$1 returning *`,
        [id],
      );
      await client.query(
        `update app.vehicles set verification_status='PENDING'
       where id=$1`,
        [doc.vehicle_id],
      );
      return updated.rows[0];
    });
    response.setHeader('Cache-Control', 'no-store');
    response.json({
      data: {
        ...display(completed),
        notice:
          'File received. Official document authenticity was not checked.',
      },
    });
  }),
);

router.get(
  '/documents/:documentId/download',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.documentId);
    const found = await pool.query(
      'select * from app.vehicle_documents where id=$1',
      [id],
    );
    const doc = found.rows[0];
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Document not found');
    await requireBusiness(actor, doc.owner_business_id, 'FLEET_OPERATOR');
    if (!doc.uploaded_at)
      throw new ApiError(
        409,
        'UPLOAD_INCOMPLETE',
        'Document upload is not complete',
      );
    const signed = await documentStorage().createSignedUrl(
      doc.storage_path,
      300,
    );
    if (signed.error || !signed.data)
      throw new ApiError(503, 'STORAGE_UNAVAILABLE', 'Could not open document');
    response.setHeader('Cache-Control', 'no-store');
    response.json({
      data: {
        documentId: id,
        signedReadUrl: signed.data.signedUrl,
        expiresInSeconds: 300,
      },
    });
  }),
);

router.patch(
  '/documents/:documentId/verification',
  asyncRoute(async () => {
    throw new ApiError(
      410,
      'ADMIN_VERIFICATION_REQUIRED',
      `Document reviews are managed in the ${config.APP_NAME} Admin website`,
    );
  }),
);

export default router;
