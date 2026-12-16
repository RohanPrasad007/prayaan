import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { expect } from 'vitest';
import { config } from '../config.js';
import { storage } from '../storage.js';
import {
  withCurrentReviewedDriverFixture,
  type ReviewedDriverFixture,
} from './current-reviewed-driver-http-fixture.js';

type DocumentKind =
  | 'REGISTRATION_CERTIFICATE'
  | 'FITNESS_CERTIFICATE'
  | 'INSURANCE_POLICY'
  | 'POLLUTION_UNDER_CONTROL';
export type ReviewedVehicleFixture = ReviewedDriverFixture & {
  vehicle: string;
  documents: string[];
  createDocumentIntent: (kind: DocumentKind) => Promise<any>;
  vehicleApproval: { status: string; revision: number; auditId: string };
};

/** Current scoped Fleet uploads and independent Admin review. Synthetic bytes
 * exercise provenance/state only, never official document authenticity. */
export async function withCurrentReviewedVehicleFixture(
  options: {
    base: string;
    codeForEmail: (email: string) => string | undefined;
  },
  run: (f: ReviewedVehicleFixture) => Promise<void>,
) {
  await withCurrentReviewedDriverFixture(options, async (f) => {
    await withCurrentVehicleApproval(f, run);
  });
}

/** Reuse the same real review workflow for another owned subject. */
export async function withCurrentVehicleApproval(
  f: ReviewedDriverFixture,
  run: (f: ReviewedVehicleFixture) => Promise<void>,
) {
  const vehicle = await f.createVehicle();
  const bucket = storage(config.FLEET_DOCUMENT_BUCKET);
  const paths: string[] = [],
    documents: string[] = [];
  const bytes = await sharp({
    create: { width: 8, height: 8, channels: 3, background: '#637952' },
  })
    .png()
    .toBuffer();
  const expiresOn = new Date(Date.now() + 5 * 86400000)
    .toISOString()
    .slice(0, 10);
  const path = `/platform/verifications/VEHICLE/${vehicle}`;
  const createDocumentIntent = async (kind: DocumentKind) => {
    const response = await f.request(
      `/api/v1/vehicles/${vehicle}/document-upload-intents`,
      {
        documentType: kind,
        fileName: `${kind}.png`,
        mimeType: 'image/png',
        sizeBytes: bytes.length,
        documentNumber: `controlled-${randomUUID()}`,
        ...(kind === 'REGISTRATION_CERTIFICATE'
          ? {}
          : { validUntil: expiresOn }),
      },
      f.fleet,
    );
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    const ticket = response.body.data;
    paths.push(ticket.storagePath);
    documents.push(ticket.documentId);
    expect(ticket).toMatchObject({
      status: 'UPLOAD_PENDING',
      bucket: config.FLEET_DOCUMENT_BUCKET,
    });
    return ticket;
  };
  const assertIncomplete = async () => {
    const current = await f.reviewer.call(path);
    expect(current.status, JSON.stringify(current.body)).toBe(200);
    expect(current.body.data.canApprove).toBe(false);
    const refused = await f.reviewer.call(path, {
      decision: 'APPROVE',
      reason: 'Controlled incomplete vehicle approval',
      expectedRevision: current.body.data.revision,
    });
    expect(refused).toMatchObject({
      status: 409,
      body: { error: { code: 'VERIFICATION_DOCUMENTS_REQUIRED' } },
    });
  };
  try {
    await assertIncomplete();
    const kinds: DocumentKind[] = [
      'REGISTRATION_CERTIFICATE',
      'FITNESS_CERTIFICATE',
      'INSURANCE_POLICY',
      'POLLUTION_UNDER_CONTROL',
    ];
    for (const [index, kind] of kinds.entries()) {
      const ticket = await createDocumentIntent(kind);
      if (index === 0) {
        const listed = await f.request(
          `/api/v1/documents?businessId=${f.business}&vehicleId=${vehicle}`,
          undefined,
          f.fleet,
          'GET',
        );
        expect(listed.status).toBe(200);
        expect(listed.body.data).toHaveLength(1);
        expect(listed.body.data[0]).toMatchObject({
          id: ticket.documentId,
          verificationStatus: 'UPLOAD_PENDING',
        });
        const single = await f.request(
          `/api/v1/documents/${ticket.documentId}`,
          undefined,
          f.fleet,
          'GET',
        );
        expect(single.status).toBe(200);
        expect(single.body.data.id).toBe(ticket.documentId);
        const outsider = await f.loginFleet();
        await f.createFleet(outsider);
        const deniedList = await f.request(
          `/api/v1/documents?businessId=${f.business}`,
          undefined,
          outsider,
          'GET',
        );
        expect(deniedList.status).toBe(403);
        const vendor = await f.loginVendor();
        expect(
          (
            await f.request(
              `/api/v1/documents?businessId=${f.business}`,
              undefined,
              vendor,
              'GET',
            )
          ).status,
        ).toBe(403);
        expect(
          (
            await f.request(
              `/api/v1/documents/${ticket.documentId}`,
              undefined,
              vendor,
              'GET',
            )
          ).status,
        ).toBe(404);
        const denied = await f.request(
          `/api/v1/documents/${ticket.documentId}`,
          undefined,
          outsider,
          'GET',
        );
        expect(denied.status).toBe(404);
        const deniedDownload = await f.request(
          `/api/v1/documents/${ticket.documentId}/download`,
          undefined,
          outsider,
          'GET',
        );
        expect(deniedDownload.status).toBe(404);
        expect(
          (
            await f.request(
              `/api/v1/documents/${ticket.documentId}/verification`,
              { status: 'VERIFIED' },
              f.fleet,
              'PATCH',
            )
          ).status,
        ).toBe(410);
        await assertIncomplete();
      }
      expect(
        (
          await bucket.uploadToSignedUrl(
            ticket.storagePath,
            ticket.token,
            bytes,
            { contentType: 'image/png' },
          )
        ).error,
      ).toBeNull();
      const completed = await f.request(
        `/api/v1/documents/${ticket.documentId}/complete`,
        {},
        f.fleet,
      );
      expect(completed.status, JSON.stringify(completed.body)).toBe(200);
      expect(completed.body.data.status).toBe('PENDING_REVIEW');
      const view = await f.reviewer.call(
        `/platform/document-reviews/VEHICLE_DOCUMENT/${ticket.documentId}`,
      );
      expect(view.status, JSON.stringify(view.body)).toBe(200);
      expect(view.body.data.officialVerification).toBe(false);
      const read = await fetch(view.body.data.signedReadUrl);
      expect(read.status).toBe(200);
      expect(Buffer.from(await read.arrayBuffer())).toEqual(bytes);
      const reviewPath = `/platform/document-reviews/VEHICLE_DOCUMENT/${ticket.documentId}`;
      const payload = {
        decision: 'MANUALLY_REVIEWED',
        checksPerformed: ['Controlled synthetic bytes inspected'],
        reason: 'Controlled independent manual vehicle review',
        expiresOn,
      };
      const key = randomUUID();
      const reviewed = await f.reviewer.call(reviewPath, payload, key);
      expect(reviewed.status, JSON.stringify(reviewed.body)).toBe(201);
      const replay = await f.reviewer.call(reviewPath, payload, key);
      expect(replay.status).toBe(201);
      expect(replay.body.data).toEqual(reviewed.body.data);
      if (index === 0) await assertIncomplete();
    }
    const ready = await f.reviewer.call(path);
    expect(ready.status).toBe(200);
    expect(ready.body.data).toMatchObject({
      canApprove: true,
      status: 'PENDING',
    });
    const payload = {
        decision: 'APPROVE',
        reason: 'Controlled vehicle after independent document review',
        expectedRevision: ready.body.data.revision,
      },
      key = randomUUID();
    const approval = await f.reviewer.call(path, payload, key);
    expect(approval.status, JSON.stringify(approval.body)).toBe(200);
    expect(approval.body.data).toMatchObject({
      status: 'VERIFIED',
      officialVerification: false,
    });
    const replay = await f.reviewer.call(path, payload, key);
    expect(replay.status).toBe(200);
    expect(replay.body.data).toEqual(approval.body.data);
    await run({
      ...f,
      vehicle,
      documents,
      createDocumentIntent,
      vehicleApproval: approval.body.data,
    });
  } finally {
    if (paths.length) expect((await bucket.remove(paths)).error).toBeNull();
  }
}
