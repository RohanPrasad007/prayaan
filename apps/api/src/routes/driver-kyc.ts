import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from '../http.js';
import { storage } from '../storage.js';
import { requireDriver } from './fleet.js';
import {
  driverKycSubmissionSchema,
  driverKycUploadIntentSchema,
} from './driver-kyc-schema.js';

const router = Router();
const uuid = z.uuid();
const mimeTypes = { 'image/jpeg': 'jpg', 'image/png': 'png' } as const;

router.post(
  '/driver/kyc-upload-intents',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor, false);
    const input = parse(driverKycUploadIntentSchema, request.body);
    const state = await pool.query(
      'select kyc_status from app.drivers where id=$1',
      [driver.id],
    );
    if (
      !['NOT_STARTED', 'PENDING', 'REJECTED', 'SUBMITTED'].includes(
        state.rows[0]?.kyc_status,
      )
    ) {
      throw new ApiError(409, 'KYC_CLOSED', 'KYC submission is not open');
    }
    const simulated = false;
    const path = `${simulated ? 'kyc-demo' : 'kyc'}/${driver.id}/${crypto.randomUUID()}.${mimeTypes[input.mimeType]}`;
    const signed = await storage().createSignedUploadUrl(path);
    if (signed.error || !signed.data)
      throw new ApiError(
        503,
        'STORAGE_UNAVAILABLE',
        'Could not create upload URL',
      );
    const created = await pool.query(
      `insert into app.driver_kyc_assets (driver_id,document_type,storage_path,mime_type,max_bytes)
     values ($1,$2,$3,$4,$5) returning id`,
      [driver.id, input.documentType, path, input.mimeType, input.sizeBytes],
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.status(201).json({
      data: {
        assetId: created.rows[0].id,
        documentType: input.documentType,
        signedUrl: signed.data.signedUrl,
        token: signed.data.token,
        storagePath: path,
        bucket: config.STORAGE_BUCKET,
        simulated,
      },
    });
  }),
);

router.post(
  '/driver/kyc-documents/:assetId/complete',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor, false);
    const id = parse(uuid, request.params.assetId);
    const result = await pool.query(
      'select * from app.driver_kyc_assets where id=$1 and driver_id=$2',
      [id, driver.id],
    );
    const asset = result.rows[0];
    if (!asset || asset.status !== 'PENDING')
      throw new ApiError(
        404,
        'KYC_ASSET_NOT_FOUND',
        'Pending KYC upload not found',
      );
    let info = await storage().info(asset.storage_path);
    for (const delay of [250, 500, 1000, 2000] as const) {
      if (info.data || String(info.error?.statusCode) !== '404') break;
      await new Promise((resolve) => setTimeout(resolve, delay));
      info = await storage().info(asset.storage_path);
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
        'Could not inspect KYC upload',
      );
    }
    if (
      typeof info.data.size !== 'number' ||
      info.data.size <= 0 ||
      info.data.size > asset.max_bytes ||
      info.data.contentType !== asset.mime_type
    ) {
      await pool.query(
        "update app.driver_kyc_assets set status='REJECTED' where id=$1",
        [id],
      );
      throw new ApiError(
        400,
        'INVALID_KYC_ASSET',
        'Uploaded image type or size differs from intent',
      );
    }
    const updated = await pool.query(
      `update app.driver_kyc_assets set status='READY',verified_at=now()
     where id=$1 and driver_id=$2 and status='PENDING'
     returning id,document_type,status,verified_at`,
      [id, driver.id],
    );
    if (!updated.rows[0])
      throw new ApiError(
        409,
        'KYC_ASSET_NOT_PENDING',
        'KYC upload was already completed',
      );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        assetId: updated.rows[0].id,
        documentType: updated.rows[0].document_type,
        status: updated.rows[0].status,
        verifiedAt: updated.rows[0].verified_at,
        identityVerified: false,
        simulated: false,
      },
    });
  }),
);

router.get(
  '/driver/kyc-documents',
  asyncRoute(async (request, response) => {
    const driver = await requireDriver((request as AuthedRequest).actor, false);
    const rows = await pool.query(
      `select id,document_type,mime_type,status,verified_at,submitted_at,created_at,app.document_review_state('DRIVER_ASSET',id) as review_state
     from app.driver_kyc_assets where driver_id=$1 order by created_at desc`,
      [driver.id],
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: rows.rows.map(({ review_state, ...asset }) => ({
        ...asset,
        reviewState: review_state,
      })),
    });
  }),
);

router.get(
  '/drivers/:driverId/kyc-documents',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driverId = parse(uuid, request.params.driverId);
    const metadataOnly =
      parse(
        z.object({ metadataOnly: z.enum(['true', 'false']).optional() }),
        request.query,
      ).metadataOnly === 'true';
    const owner = await pool.query(
      'select owner_business_id,kyc_status,kyc_submitted_at from app.drivers where id=$1',
      [driverId],
    );
    if (!owner.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Driver not found');
    await requireBusiness(
      actor,
      owner.rows[0].owner_business_id,
      'FLEET_OPERATOR',
    );
    const assets = await pool.query(
      `select id,document_type,storage_path,mime_type,status,submitted_at,created_at,app.document_review_state('DRIVER_ASSET',id) as review_state
     from app.driver_kyc_assets where driver_id=$1 and submitted_at is not null order by created_at desc`,
      [driverId],
    );
    const documents = await Promise.all(
      assets.rows.map(async (asset) => {
        const signed = metadataOnly
          ? null
          : await storage().createSignedUrl(asset.storage_path, 300);
        if (!metadataOnly && (signed?.error || !signed?.data))
          throw new ApiError(
            503,
            'STORAGE_UNAVAILABLE',
            'Could not open KYC review image',
          );
        return {
          assetId: asset.id,
          documentType: asset.document_type,
          mimeType: asset.mime_type,
          status: asset.status,
          submittedAt: asset.submitted_at,
          createdAt: asset.created_at,
          signedReadUrl: signed?.data?.signedUrl ?? null,
          reviewState: asset.review_state ?? null,
          expiresInSeconds: metadataOnly ? null : 300,
        };
      }),
    );
    response.setHeader('Cache-Control', 'no-store');
    response.json({
      data: {
        driverId,
        kycStatus: owner.rows[0].kyc_status,
        submittedAt: owner.rows[0].kyc_submitted_at,
        simulated: false,
        documents,
      },
    });
  }),
);

router.post(
  '/driver/submit-kyc',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor, false);
    const input = parse(driverKycSubmissionSchema, request.body);
    if (
      new Set(input.documentAssetIds).size !== input.documentAssetIds.length
    ) {
      throw new ApiError(
        400,
        'DUPLICATE_ASSET',
        'Document assets must be distinct',
      );
    }
    const submitted = await transaction(async (client) => {
      const state = await client.query(
        'select kyc_status from app.drivers where id=$1 for update',
        [driver.id],
      );
      if (
        !['NOT_STARTED', 'PENDING', 'REJECTED', 'SUBMITTED'].includes(
          state.rows[0]?.kyc_status,
        )
      ) {
        throw new ApiError(409, 'KYC_CLOSED', 'KYC submission is not open');
      }
      const assets = await client.query(
        `select id,document_type,status from app.driver_kyc_assets
       where driver_id=$1 and id=any($2::uuid[]) for update`,
        [driver.id, input.documentAssetIds],
      );
      const kinds = new Set(
        assets.rows.map((row) => row.document_type as string),
      );
      if (
        assets.rowCount !== input.documentAssetIds.length ||
        assets.rows.some((row) => row.status !== 'READY') ||
        !kinds.has('AADHAAR_FRONT') ||
        !kinds.has('DRIVING_LICENSE')
      ) {
        throw new ApiError(
          409,
          'KYC_DOCUMENTS_INCOMPLETE',
          'Ready Aadhaar front and driving license images are required',
        );
      }
      await client.query(
        'update app.driver_kyc_assets set submitted_at=now() where id=any($1::uuid[])',
        [input.documentAssetIds],
      );
      const updated = await client.query(
        `update app.drivers set kyc_status='SUBMITTED',kyc_submitted_at=now(),kyc_consent_version=$2
       where id=$1 returning id,kyc_status,kyc_submitted_at`,
        [driver.id, input.consentVersion],
      );
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('DRIVER_KYC_SUBMITTED',$1,$2)",
        [
          driver.id,
          JSON.stringify({
            ownerBusinessId: driver.owner_business_id,
            simulated: false,
          }),
        ],
      );
      return updated.rows[0];
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        driverId: submitted.id,
        kycStatus: submitted.kyc_status,
        submittedAt: submitted.kyc_submitted_at,
        simulated: false,
        notice:
          'Submitted for independent manual review. Identity and driving licence have not been issuer-verified.',
      },
    });
  }),
);

// Retired: only the platform Admin workflow can decide.
router.post(
  '/driver/demo-kyc-approve',
  asyncRoute(async () => {
    throw new ApiError(
      410,
      'ADMIN_VERIFICATION_REQUIRED',
      `Verification is managed in the ${config.APP_NAME} Admin website`,
    );
  }),
);

export default router;
