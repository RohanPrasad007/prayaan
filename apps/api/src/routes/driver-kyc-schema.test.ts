import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { driverKycSubmissionSchema, driverKycUploadIntentSchema } from './driver-kyc-schema.js';

const assetIds = [
  '550e8400-e29b-41d4-a716-446655440001',
  '550e8400-e29b-41d4-a716-446655440002',
];

it('publishes the simulated KYC request shapes used by the API', () => {
  const document = JSON.parse(readFileSync(
    new URL('../../../../docs/api/openapi.yaml', import.meta.url), 'utf8',
  ));
  for (const [schema, path] of [
    [driverKycUploadIntentSchema, '/api/v1/driver/kyc-upload-intents'],
    [driverKycSubmissionSchema, '/api/v1/driver/submit-kyc'],
  ] as const) {
    const published = z.toJSONSchema(schema, { io: 'input' });
    delete published.$schema;
    const documented = structuredClone(
      document.paths[path].post.requestBody.content['application/json'].schema,
    );
    if (path.endsWith('/submit-kyc')) {
      expect(documented.properties.documentAssetIds.uniqueItems).toBe(true);
      delete documented.properties.documentAssetIds.uniqueItems;
    }
    expect(documented).toEqual(published);
  }
});

it('rejects unsupported synthetic uploads and invalid consent', () => {
  expect(driverKycUploadIntentSchema.safeParse({
    documentType: 'DRIVING_LICENSE', mimeType: 'image/png', sizeBytes: 6_000_000,
  }).success).toBe(true);
  expect(driverKycUploadIntentSchema.safeParse({
    documentType: 'PASSPORT', mimeType: 'image/png', sizeBytes: 100,
  }).success).toBe(false);
  expect(driverKycUploadIntentSchema.safeParse({
    documentType: 'DRIVING_LICENSE', mimeType: 'image/png', sizeBytes: 100,
    extra: true,
  }).success).toBe(false);
  expect(driverKycSubmissionSchema.safeParse({
    documentAssetIds: assetIds, consentVersion: ' ',
  }).success).toBe(false);
  expect(driverKycSubmissionSchema.parse({
    documentAssetIds: assetIds, consentVersion: '  v1  ',
  }).consentVersion).toBe('v1');
});
