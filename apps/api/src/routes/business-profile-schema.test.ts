import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { updateBusinessProfileSchema } from './business-profile-schema.js';

it('keeps profile update validation and OpenAPI aligned', () => {
  const document = JSON.parse(readFileSync(
    new URL('../../../../docs/api/openapi.yaml', import.meta.url), 'utf8',
  ));
  const published = document.paths['/api/v1/me/profile']
    .patch.requestBody.content['application/json'].schema;
  const runtime = z.toJSONSchema(updateBusinessProfileSchema, { io: 'input' });
  expect(published).toEqual(runtime);
  expect(updateBusinessProfileSchema.safeParse({ displayName: ' ' }).success).toBe(false);
  expect(updateBusinessProfileSchema.parse({ displayName: '  Lakshay  ' }).displayName).toBe('Lakshay');
});
