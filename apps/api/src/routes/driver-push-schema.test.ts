import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { registerDriverPushDeviceSchema } from './driver-push-schema.js';

it('keeps driver push registration validation and OpenAPI aligned', () => {
  const document = JSON.parse(readFileSync(
    new URL('../../../../docs/api/openapi.yaml', import.meta.url), 'utf8',
  ));
  const published = document.paths['/api/v1/driver/push-devices/{deviceId}']
    .put.requestBody.content['application/json'].schema;
  const runtime = z.toJSONSchema(registerDriverPushDeviceSchema, { io: 'input' });
  delete runtime.$schema;
  expect(published).toEqual(runtime);
  expect(registerDriverPushDeviceSchema.safeParse({ expoPushToken: 'short' }).success).toBe(false);
  expect(registerDriverPushDeviceSchema.safeParse({ expoPushToken: 'ExponentPushToken[valid-length]' }).success).toBe(true);
});
