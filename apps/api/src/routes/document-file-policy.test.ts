import { afterEach, expect, it, vi } from 'vitest';
import {
  packetDocumentPath,
  validateDocumentFile,
  isPartyEwayFilePath,
} from '@vt/api-contract/document-file-policy';
import { readEwayFile } from '../party-eway-file.js';
const cargo = '11111111-1111-4111-8111-111111111111',
  bill = '22222222-2222-4222-8222-222222222222';
const doc = {
  kind: 'E_WAY_BILL',
  source: 'PARTY_SUPPLIED',
  official: false,
  status: 'PARTY_SUPPLIED',
  documentId: bill,
  downloadUrl: `/api/v1/consignments/${cargo}/eway/${bill}/download`,
  expiresAt: '2030-01-01T00:00:00Z',
};
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5V0AAAAASUVORK5CYII=',
  'base64',
);
afterEach(() => vi.unstubAllGlobals());
it('binds party status, source, file path and packet identities', () => {
  expect(packetDocumentPath(doc, cargo)).toBe(doc.downloadUrl + '?format=file');
  expect(isPartyEwayFilePath(doc.downloadUrl + '?format=file')).toBe(true);
  expect(() =>
    packetDocumentPath({ ...doc, documentId: cargo }, cargo),
  ).toThrow(/identity/);
  expect(() => packetDocumentPath(doc, bill)).toThrow(/identity/);
});
it.each(['REJECTED', 'CANCELLED', 'EXPIRED', 'UPLOAD_PENDING', 'SIMULATED'])(
  'rejects %s party records',
  (status) => expect(() => packetDocumentPath({ ...doc, status })).toThrow(),
);
it.each([
  'https://other.test/a',
  '//other.test/a',
  doc.downloadUrl + '?format=file&x=1',
  doc.downloadUrl + '/../download',
])('rejects unsafe file paths %s', (downloadUrl) =>
  expect(() => packetDocumentPath({ ...doc, downloadUrl })).toThrow(),
);
it('distinguishes complete PDFs, PNG and JPEG from MIME spoofing and truncation', () => {
  expect(validateDocumentFile(png, 'image/png', true).extension).toBe('png');
  expect(
    validateDocumentFile(
      Buffer.from('%PDF-1.7\nfixture\n%%EOF'),
      'application/pdf',
    ).extension,
  ).toBe('pdf');
  expect(
    validateDocumentFile(
      Uint8Array.of(255, 216, 255, 224, 0, 0, 255, 217),
      'image/jpeg',
      true,
    ).extension,
  ).toBe('jpg');
  expect(() => validateDocumentFile(png, 'application/pdf', true)).toThrow();
  expect(() =>
    validateDocumentFile(png.subarray(0, 20), 'image/png', true),
  ).toThrow();
  expect(() => validateDocumentFile(png, 'image/png')).toThrow();
});
it('bounds storage bytes and does not forward VT credentials to signed storage', async () => {
  const fetcher = vi.fn(
    async () => new Response(png, { headers: { 'content-type': 'image/png' } }),
  );
  vi.stubGlobal('fetch', fetcher);
  expect(
    Buffer.from(
      (
        await readEwayFile(
          'https://example.test/signed',
          'image/png',
          png.length,
        )
      ).bytes,
    ),
  ).toEqual(png);
  expect(fetcher.mock.calls[0]).toEqual([
    'https://example.test/signed',
    expect.objectContaining({
      redirect: 'error',
      signal: expect.any(AbortSignal),
    }),
  ]);
});
it('rejects changed content type and incomplete storage bodies', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(png, { headers: { 'content-type': 'text/html' } }),
    ),
  );
  await expect(
    readEwayFile('https://example.test/a', 'image/png', png.length),
  ).rejects.toMatchObject({ code: 'EWAY_FILE_INVALID' });
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(png.subarray(0, 10), {
          headers: { 'content-type': 'image/png' },
        }),
    ),
  );
  await expect(
    readEwayFile('https://example.test/a', 'image/png', png.length),
  ).rejects.toMatchObject({ code: 'EWAY_FILE_INVALID' });
});
