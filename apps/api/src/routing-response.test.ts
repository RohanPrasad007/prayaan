import { expect, it } from 'vitest';
import {
  routingResponseJson,
  ROUTING_RESPONSE_MAX_BYTES,
} from './routing-response.js';
it('rejects declared and streamed oversized responses before parse', async () => {
  await expect(
    routingResponseJson(
      new Response('{}', {
        headers: { 'content-length': String(ROUTING_RESPONSE_MAX_BYTES + 1) },
      }),
    ),
  ).rejects.toMatchObject({ code: 'ROUTE_GEOMETRY_TOO_LARGE' });
  await expect(
    routingResponseJson(
      new Response(' '.repeat(ROUTING_RESPONSE_MAX_BYTES + 1)),
    ),
  ).rejects.toMatchObject({ code: 'ROUTE_GEOMETRY_TOO_LARGE' });
});
it('classifies invalid JSON and accepts valid bounded provider JSON', async () => {
  await expect(
    routingResponseJson(new Response('not json')),
  ).rejects.toMatchObject({ code: 'ROUTING_PROVIDER_UNAVAILABLE' });
  await expect(
    routingResponseJson(new Response('{"features":[]}')),
  ).resolves.toEqual({ features: [] });
});
