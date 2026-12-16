import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { expect } from 'vitest';
import { storage } from '../storage.js';
import { withCurrentDriverFixture } from './current-driver-http-fixture.js';
import {
  withCurrentReviewerFixture,
  type CurrentReviewer,
} from './current-reviewer-http-fixture.js';

type DriverFixture = Parameters<
  Parameters<typeof withCurrentDriverFixture>[1]
>[0];
export type ReviewedDriverFixture = DriverFixture & {
  identity: Awaited<ReturnType<DriverFixture['loginDriver']>>;
  reviewer: CurrentReviewer;
  assets: string[];
  approval: { status: string; revision: number; auditId: string };
};
/** Executes upload, submission, independent manual reviews and explicit final
 * approval through real sessions/APIs. Controlled images are not issuer evidence. */
export async function withCurrentReviewedDriverFixture(
  options: {
    base: string;
    codeForEmail: (email: string) => string | undefined;
  },
  run: (f: ReviewedDriverFixture) => Promise<void>,
) {
  await withCurrentReviewerFixture(options, async (reviewer) => {
    await withCurrentDriverFixture(options, async (f) => {
      await withCurrentDriverApproval(f, reviewer, run);
    });
  });
}

/** Reuse the same real review workflow for another owned subject. */
export async function withCurrentDriverApproval(
  f: DriverFixture,
  reviewer: CurrentReviewer,
  run: (f: ReviewedDriverFixture) => Promise<void>,
) {
  const paths: string[] = [],
    assets: string[] = [];
  try {
    const challenge = await f.request('/api/v1/driver/activation-challenge', {
      email: f.email,
      code: f.code,
    });
    expect(challenge.status, JSON.stringify(challenge.body)).toBe(200);
    const identity = await f.loginDriver();
    expect(
      (await f.request('/api/v1/driver/activate', { code: f.code }, identity))
        .status,
    ).toBe(200);
    const bytes = await sharp({
      create: { width: 8, height: 8, channels: 3, background: '#527963' },
    })
      .png()
      .toBuffer();
    for (const documentType of ['AADHAAR_FRONT', 'DRIVING_LICENSE']) {
      const intent = await f.request(
        '/api/v1/driver/kyc-upload-intents',
        { documentType, mimeType: 'image/png', sizeBytes: bytes.length },
        identity,
      );
      expect(intent.status, JSON.stringify(intent.body)).toBe(201);
      const upload = intent.body.data;
      paths.push(upload.storagePath);
      assets.push(upload.assetId);
      const uploaded = await storage().uploadToSignedUrl(
        upload.storagePath,
        upload.token,
        bytes,
        { contentType: 'image/png' },
      );
      expect(uploaded.error).toBeNull();
      const completed = await f.request(
        `/api/v1/driver/kyc-documents/${upload.assetId}/complete`,
        {},
        identity,
      );
      expect(completed.status, JSON.stringify(completed.body)).toBe(200);
      expect(completed.body.data).toMatchObject({
        status: 'READY',
        identityVerified: false,
        simulated: false,
      });
    }
    const submitted = await f.request(
      '/api/v1/driver/submit-kyc',
      { documentAssetIds: assets, consentVersion: 'controlled-fixture-v1' },
      identity,
    );
    expect(submitted.status, JSON.stringify(submitted.body)).toBe(200);
    expect(submitted.body.data).toMatchObject({
      kycStatus: 'SUBMITTED',
      simulated: false,
    });
    const path = `/platform/verifications/DRIVER/${f.driver}`;
    const initial = await reviewer.call(path);
    expect(initial.status, JSON.stringify(initial.body)).toBe(200);
    expect(initial.body.data.canApprove).toBe(false);
    const incomplete = await reviewer.call(path, {
      decision: 'APPROVE',
      reason: 'Controlled incomplete attempt',
      expectedRevision: initial.body.data.revision,
    });
    expect(incomplete).toMatchObject({
      status: 409,
      body: { error: { code: 'VERIFICATION_DOCUMENTS_REQUIRED' } },
    });
    for (const asset of assets) {
      const review = await reviewer.call(
        `/platform/document-reviews/DRIVER_ASSET/${asset}`,
        {
          decision: 'MANUALLY_REVIEWED',
          checksPerformed: ['Controlled fixture bytes inspected'],
          reason: 'Controlled synthetic fixture manual review',
          expiresOn: new Date(Date.now() + 86400000 * 5)
            .toISOString()
            .slice(0, 10),
        },
      );
      expect(review.status, JSON.stringify(review.body)).toBe(201);
    }
    const ready = await reviewer.call(path);
    expect(ready.body.data.canApprove).toBe(true);
    expect(ready.body.data.status).toBe('SUBMITTED');
    const payload = {
        decision: 'APPROVE',
        reason: 'Controlled independent fixture final decision',
        expectedRevision: ready.body.data.revision,
      },
      key = randomUUID();
    const approval = await reviewer.call(path, payload, key);
    expect(approval.status, JSON.stringify(approval.body)).toBe(200);
    expect(approval.body.data).toMatchObject({
      status: 'APPROVED',
      officialVerification: false,
    });
    const replay = await reviewer.call(path, payload, key);
    expect(replay.status).toBe(200);
    expect(replay.body.data).toEqual(approval.body.data);
    await run({
      ...f,
      identity,
      reviewer,
      assets,
      approval: approval.body.data,
    });
  } finally {
    if (paths.length) expect((await storage().remove(paths)).error).toBeNull();
  }
}
