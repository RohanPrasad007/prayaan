import { randomUUID } from 'node:crypto';

/** Controlled private object adapter for isolated SQL tests, never production.
 * Bytes, MIME, bucket boundaries, upload tokens and cleanup remain observable.
 * This does not establish Supabase service policy or provider delivery.
 */
const buckets = new Map<
  string,
  Map<string, { bytes: Uint8Array; contentType: string }>
>();
const tokens = new Map<
  string,
  { bucket: string; path: string; expires: number }
>();
const reads = new Map<
  string,
  { bucket: string; path: string; expires: number }
>();
let fetchInstalled = false;
export function installMemoryStorageFetch() {
  if (fetchInstalled) return;
  fetchInstalled = true;
  const request = globalThis.fetch;
  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.origin !== 'https://storage.example.test')
      return request(input, init);
    const token = url.pathname.replace(/^\/read\//, ''),
      grant = reads.get(token);
    const item =
      grant && grant.expires > Date.now()
        ? buckets.get(grant.bucket)?.get(grant.path)
        : undefined;
    if (!item)
      return Promise.resolve(
        new Response('Unavailable test object', { status: 404 }),
      );
    return Promise.resolve(
      new Response(Uint8Array.from(item.bytes), {
        headers: { 'content-type': item.contentType },
      }),
    );
  }) as typeof fetch;
}
const failure = (statusCode: string, message: string) => ({
  data: null,
  error: { statusCode, message },
});
export function memoryStorage(bucket = 'prayaan-private') {
  if (!buckets.has(bucket)) buckets.set(bucket, new Map());
  const objects = buckets.get(bucket)!;
  return {
    async upload(
      path: string,
      body: Blob | ArrayBuffer | Uint8Array,
      options: { contentType?: string; upsert?: boolean } = {},
    ) {
      if (objects.has(path) && !options.upsert)
        return failure('409', 'Object already exists');
      const bytes =
        body instanceof Blob
          ? new Uint8Array(await body.arrayBuffer())
          : body instanceof ArrayBuffer
            ? new Uint8Array(body)
            : new Uint8Array(body);
      objects.set(path, {
        bytes,
        contentType: options.contentType ?? 'application/octet-stream',
      });
      return {
        data: { path, id: randomUUID(), fullPath: `${bucket}/${path}` },
        error: null,
      };
    },
    async createSignedUploadUrl(path: string) {
      const token = randomUUID();
      tokens.set(token, { bucket, path, expires: Date.now() + 7200000 });
      return {
        data: {
          path,
          token,
          signedUrl: `https://storage.example.test/upload/${encodeURIComponent(bucket)}/${encodeURIComponent(path)}?token=${token}`,
        },
        error: null,
      };
    },
    async uploadToSignedUrl(
      path: string,
      token: string,
      body: Blob | ArrayBuffer | Uint8Array,
      options: { contentType?: string; upsert?: boolean } = {},
    ) {
      const grant = tokens.get(token);
      if (
        !grant ||
        grant.bucket !== bucket ||
        grant.path !== path ||
        grant.expires <= Date.now()
      )
        return failure('403', 'Invalid upload token');
      return this.upload(path, body, options);
    },
    async info(path: string) {
      const item = objects.get(path);
      return item
        ? {
            data: {
              size: item.bytes.byteLength,
              contentType: item.contentType,
            },
            error: null,
          }
        : failure('404', 'Object not found');
    },
    async download(path: string) {
      const item = objects.get(path);
      return item
        ? {
            data: new Blob([Uint8Array.from(item.bytes)], {
              type: item.contentType,
            }),
            error: null,
          }
        : failure('404', 'Object not found');
    },
    async createSignedUrl(path: string, expiresIn: number) {
      if (!objects.has(path)) return failure('404', 'Object not found');
      const token = randomUUID();
      reads.set(token, {
        bucket,
        path,
        expires: Date.now() + expiresIn * 1000,
      });
      return {
        data: {
          signedUrl: `https://storage.example.test/read/${token}`,
        },
        error: null,
      };
    },
    async remove(paths: string[]) {
      for (const path of paths) objects.delete(path);
      return { data: paths.map((name) => ({ name })), error: null };
    },
  };
}
