import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { consignmentReadySchema } from './consignment-ready-schema.js';

const validCargo = {
  weightKg: 1200,
  volumeM3: 4,
  packageEquivalent: 12,
  packageCount: 12,
};

describe('consignment readiness contract', () => {
  it('uses the runtime request schema in OpenAPI', () => {
    const document = JSON.parse(
      readFileSync(
        new URL('../../../../docs/api/openapi.yaml', import.meta.url),
        'utf8',
      ),
    );
    const generated = z.toJSONSchema(consignmentReadySchema, { io: 'input' });
    delete generated.$schema;
    expect(
      document.paths['/api/v1/consignments/{consignmentId}/ready'].post
        .requestBody.content['application/json'].schema,
    ).toEqual(generated);
  });

  it('requires measured cargo and validates the pickup location', () => {
    expect(consignmentReadySchema.parse(validCargo)).toMatchObject({
      ...validCargo,
      requiresRefrigeration: false,
      isHazmat: false,
    });
    expect(
      consignmentReadySchema.safeParse({ ...validCargo, packageCount: 0 })
        .success,
    ).toBe(false);
    expect(
      consignmentReadySchema.safeParse({ ...validCargo, origin: { city: 'X' } })
        .success,
    ).toBe(false);
    expect(
      consignmentReadySchema.safeParse({
        ...validCargo,
        origin: { city: 'Mumbai', latitude: 19.07 },
      }).success,
    ).toBe(false);
  });
  it('requires explicit profile confirmation and handling without accepting forged totals', () => {
    const profile = {
      mode: 'PROFILE',
      expectedConsignmentVersion: 2,
      expectedPackingVersion: 1,
      sellerConfirmed: true,
      requiredBodyType: null,
      requiresRefrigeration: false,
      isHazmat: false,
    };
    expect(consignmentReadySchema.safeParse(profile).success).toBe(true);
    for (const key of [
      'sellerConfirmed',
      'expectedPackingVersion',
      'requiresRefrigeration',
      'isHazmat',
    ]) {
      const missing = { ...profile } as Record<string, unknown>;
      delete missing[key];
      expect(consignmentReadySchema.safeParse(missing).success).toBe(false);
    }
    expect(
      consignmentReadySchema.safeParse({ ...profile, weightKg: 1 }).success,
    ).toBe(false);
    expect(
      consignmentReadySchema.safeParse({ ...profile, sellerConfirmed: false })
        .success,
    ).toBe(false);
  });
});
