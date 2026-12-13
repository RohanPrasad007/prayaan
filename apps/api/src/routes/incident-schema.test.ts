import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  incidentUpdateSchema,
  reportDriverIncidentSchema,
} from './incident-schema.js';

describe('incident request contracts', () => {
  it('publishes the same request bodies enforced by the API', () => {
    const document = JSON.parse(
      readFileSync(
        new URL('../../../../docs/api/openapi.yaml', import.meta.url),
        'utf8',
      ),
    );
    for (const [schema, path] of [
      [reportDriverIncidentSchema, '/api/v1/driver/trips/{tripId}/incidents'],
      [incidentUpdateSchema, '/api/v1/incidents/{incidentId}/updates'],
    ] as const) {
      const published = z.toJSONSchema(schema, { io: 'input' });
      delete published.$schema;
      expect(
        document.paths[path].post.requestBody.content['application/json']
          .schema,
      ).toEqual(published);
    }
  });

  it('rejects undersized and oversized reports without changing accepted text', () => {
    const valid = {
      category: 'DELAY',
      description: 'Driver reported a road closure.',
    };
    expect(reportDriverIncidentSchema.parse(valid)).toEqual({
      ...valid,
      evidenceIds: [],
    });
    expect(
      reportDriverIncidentSchema.parse({
        ...valid,
        evidenceIds: ['550e8400-e29b-41d4-a716-446655440001'],
      }).evidenceIds,
    ).toHaveLength(1);
    expect(
      reportDriverIncidentSchema.safeParse({
        ...valid,
        evidenceIds: [
          '550e8400-e29b-41d4-a716-446655440001',
          '550e8400-e29b-41d4-a716-446655440001',
        ],
      }).success,
    ).toBe(false);
    expect(
      reportDriverIncidentSchema.safeParse({
        ...valid,
        evidenceIds: [
          '550e8400-e29b-41d4-a716-446655440001',
          '550e8400-e29b-41d4-a716-446655440002',
          '550e8400-e29b-41d4-a716-446655440003',
          '550e8400-e29b-41d4-a716-446655440004',
          '550e8400-e29b-41d4-a716-446655440005',
          '550e8400-e29b-41d4-a716-446655440006',
        ],
      }).success,
    ).toBe(false);
    expect(
      reportDriverIncidentSchema.safeParse({ ...valid, category: 'A' }).success,
    ).toBe(false);
    expect(
      reportDriverIncidentSchema.safeParse({
        ...valid,
        category: 'A'.repeat(81),
      }).success,
    ).toBe(false);
    expect(
      reportDriverIncidentSchema.safeParse({ ...valid, description: 'four' })
        .success,
    ).toBe(false);
    expect(
      reportDriverIncidentSchema.safeParse({
        ...valid,
        description: 'A'.repeat(4001),
      }).success,
    ).toBe(false);
  });

  it('trims incident updates and requires meaningful text', () => {
    expect(
      incidentUpdateSchema.parse({ message: '  Driver is safe  ' }),
    ).toEqual({ message: 'Driver is safe' });
    expect(incidentUpdateSchema.safeParse({ message: '    ' }).success).toBe(
      false,
    );
    expect(
      incidentUpdateSchema.safeParse({ message: 'A'.repeat(4001) }).success,
    ).toBe(false);
  });
});
