import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  driverEvidenceSchema,
  driverMediaUploadIntentSchema,
} from './driver-media-schema.js';

const mediaAssetId = '550e8400-e29b-41d4-a716-446655440001';

describe('driver media request contracts', () => {
  it('publishes the same schemas enforced by upload and evidence routes', () => {
    const document = JSON.parse(
      readFileSync(
        new URL('../../../../docs/api/openapi.yaml', import.meta.url),
        'utf8',
      ),
    );
    for (const [schema, path] of [
      [
        driverMediaUploadIntentSchema,
        '/api/v1/driver/trips/{tripId}/media-upload-intents',
      ],
      [driverEvidenceSchema, '/api/v1/driver/trips/{tripId}/evidence'],
    ] as const) {
      const published = z.toJSONSchema(schema, { io: 'input' });
      delete published.$schema;
      expect(
        document.paths[path].post.requestBody.content['application/json']
          .schema,
      ).toEqual(published);
    }
  });

  it('accepts only supported image MIME and byte sizes', () => {
    expect(
      driverMediaUploadIntentSchema.safeParse({
        mimeType: 'image/png',
        sizeBytes: 1,
      }).success,
    ).toBe(true);
    expect(
      driverMediaUploadIntentSchema.safeParse({
        mimeType: 'image/jpeg',
        sizeBytes: 6_000_000,
      }).success,
    ).toBe(true);
    for (const value of [0, -1, 1.5, 6_000_001, '68', Infinity]) {
      expect(
        driverMediaUploadIntentSchema.safeParse({
          mimeType: 'image/png',
          sizeBytes: value,
        }).success,
      ).toBe(false);
    }
    expect(
      driverMediaUploadIntentSchema.safeParse({
        mimeType: 'image/svg+xml',
        sizeBytes: 68,
      }).success,
    ).toBe(false);
  });

  it('preserves evidence defaults and rejects unsupported kinds or IDs', () => {
    expect(
      driverEvidenceSchema.parse({ kind: 'INCIDENT', mediaAssetId }),
    ).toEqual({ kind: 'INCIDENT', mediaAssetId, metadata: {} });
    expect(
      driverEvidenceSchema.safeParse({
        kind: 'INCIDENT',
        mediaAssetId: 'invalid',
      }).success,
    ).toBe(false);
    expect(
      driverEvidenceSchema.safeParse({ kind: 'UNKNOWN', mediaAssetId }).success,
    ).toBe(false);
  });
});
