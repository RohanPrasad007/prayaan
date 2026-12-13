import { ApiError } from './errors.js';
// Provider input includes properties as well as geometry; cap it before JSON parse.
export const ROUTING_RESPONSE_MAX_BYTES = 4 * 1024 * 1024;
export async function routingResponseJson(
  response: Response,
): Promise<unknown> {
  const tooLarge = () =>
    new ApiError(
      503,
      'ROUTE_GEOMETRY_TOO_LARGE',
      'The provider route response exceeds the safe size. Contact support before retrying.',
    );
  const declared = Number(response.headers.get('content-length'));
  if (declared > ROUTING_RESPONSE_MAX_BYTES) {
    await response.body?.cancel();
    throw tooLarge();
  }
  if (!response.body)
    throw new ApiError(
      503,
      'ROUTING_PROVIDER_UNAVAILABLE',
      'The routing provider returned an empty response. Retry later.',
    );
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > ROUTING_RESPONSE_MAX_BYTES) {
        await reader.cancel();
        throw tooLarge();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const buffer = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(buffer));
  } catch {
    throw new ApiError(
      503,
      'ROUTING_PROVIDER_UNAVAILABLE',
      'The routing provider returned an unreadable response. Retry later.',
    );
  }
}
