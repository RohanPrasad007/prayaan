import { randomUUID } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
import {
  memoryStorage,
  installMemoryStorageFetch,
} from './testing/memory-storage.js';
afterEach(() => vi.restoreAllMocks());
it('binds signed uploads to their bucket/path and expires both read and upload grants', async () => {
  const a = memoryStorage(randomUUID()),
    b = memoryStorage(randomUUID());
  const grant = await a.createSignedUploadUrl('one.png');
  const token = grant.data!.token;
  expect(
    (await b.uploadToSignedUrl('one.png', token, new Uint8Array([1]))).error
      ?.statusCode,
  ).toBe('403');
  expect(
    (await a.uploadToSignedUrl('other.png', token, new Uint8Array([1]))).error
      ?.statusCode,
  ).toBe('403');
  expect(
    (
      await a.uploadToSignedUrl('one.png', token, new Uint8Array([1, 2]), {
        contentType: 'image/png',
      })
    ).error,
  ).toBeNull();
  expect((await a.info('one.png')).data).toEqual({
    size: 2,
    contentType: 'image/png',
  });
  expect(
    (await a.upload('one.png', new Uint8Array([3]))).error?.statusCode,
  ).toBe('409');
  expect((await b.info('one.png')).error?.statusCode).toBe('404');
  installMemoryStorageFetch();
  const read = await a.createSignedUrl('one.png', 1);
  const url = read.data!.signedUrl;
  expect(new Uint8Array(await (await fetch(url)).arrayBuffer())).toEqual(
    new Uint8Array([1, 2]),
  );
  const now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now + 7200001);
  expect((await fetch(url)).status).toBe(404);
  expect(
    (
      await a.uploadToSignedUrl('one.png', token, new Uint8Array([3]), {
        upsert: true,
      })
    ).error?.statusCode,
  ).toBe('403');
  await a.remove(['one.png']);
  expect((await a.download('one.png')).error?.statusCode).toBe('404');
});
