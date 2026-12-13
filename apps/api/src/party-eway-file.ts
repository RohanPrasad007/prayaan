import {
  DOCUMENT_MAX_BYTES,
  validateDocumentFile,
} from '@vt/api-contract/document-file-policy';
import { ApiError } from './errors.js';
/** Fetch storage without forwarding VT credentials; bound bytes even without Content-Length. */
export async function readEwayFile(url: string, mime: string, size: number) {
  if (!Number.isInteger(size) || size <= 0 || size > 10_485_760)
    throw new ApiError(
      409,
      'EWAY_FILE_INVALID',
      'Saved document size is invalid',
    );
  const response = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  }).catch(() => {
    throw new ApiError(
      503,
      'STORAGE_UNAVAILABLE',
      'Could not download private evidence',
    );
  });
  if (!response.ok || !response.body)
    throw new ApiError(
      503,
      'STORAGE_UNAVAILABLE',
      'Could not download party-supplied evidence',
    );
  const type = (response.headers.get('content-type') ?? '')
    .split(';')[0]!
    .trim()
    .toLowerCase();
  if (
    type !== mime ||
    Number(response.headers.get('content-length') || 0) >
      Math.min(size, DOCUMENT_MAX_BYTES)
  )
    throw new ApiError(
      503,
      'EWAY_FILE_INVALID',
      'Stored evidence type or size changed',
    );
  const reader = response.body.getReader(),
    chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      length += next.value.length;
      if (length > size) throw Error('Oversized evidence');
      chunks.push(next.value);
    }
  } catch {
    await reader.cancel();
    throw new ApiError(
      503,
      'EWAY_FILE_INVALID',
      'Evidence download failed or exceeded saved size',
    );
  } finally {
    reader.releaseLock();
  }
  if (length !== size)
    throw new ApiError(
      503,
      'EWAY_FILE_INVALID',
      'Evidence download was incomplete',
    );
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    return { bytes, ...validateDocumentFile(bytes, mime, true) };
  } catch {
    throw new ApiError(
      503,
      'EWAY_FILE_INVALID',
      'Stored evidence signature or completion check failed',
    );
  }
}
