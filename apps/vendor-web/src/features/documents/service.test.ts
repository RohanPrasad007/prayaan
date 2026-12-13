import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import {
  availableDocument,
  documentPath,
  documentsService,
  packetPath,
  type PacketEntry,
} from './service';
const server = setupServer();
beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
const c = {
    tripId: '550e8400-e29b-41d4-a716-446655440001',
    consignmentId: '550e8400-e29b-41d4-a716-446655440002',
    orderId: '550e8400-e29b-41d4-a716-446655440003',
  },
  id = '550e8400-e29b-41d4-a716-446655440004';
const doc: PacketEntry = {
  kind: 'E_POD',
  status: 'AVAILABLE',
  source: 'CONFIRMED_HANDOFF',
  official: false,
  documentId: id,
  version: 1,
  issuerBusinessId: null,
  expiresAt: null,
  downloadUrl: documentPath(c, 'E_POD', id),
  notice: 'Confirmed delivery',
};
const manifest = () => ({
  tripId: c.tripId,
  revision: 'revision',
  generatedAt: 'today',
  consignments: [
    {
      consignmentId: c.consignmentId,
      consignmentRef: 'VT-ü',
      documents: [
        doc,
        ...(['INVOICE_DRAFT', 'LR_BILTY', 'E_WAY_BILL'] as const).map(
          (kind) => ({
            ...doc,
            kind,
            status: 'MISSING',
            documentId: null,
            downloadUrl: null,
          }),
        ),
      ],
    },
  ],
});
it('reads only the narrow trip/consignment manifest and validates the full four-kind response', async () => {
  server.use(
    http.get(`*${packetPath(c)}`, () =>
      HttpResponse.json({ data: manifest() }),
    ),
  );
  expect((await documentsService.read(c)).consignments).toHaveLength(1);
});
it('rejects extra pooled cargo, missing kinds and malformed/foreign identities', async () => {
  let body = manifest();
  server.use(
    http.get(`*${packetPath(c)}`, () => HttpResponse.json({ data: body })),
  );
  body = {
    ...body,
    consignments: [...body.consignments, ...body.consignments],
  };
  await expect(documentsService.read(c)).rejects.toThrow('does not match');
  body = manifest();
  body.consignments[0].documents = [];
  await expect(documentsService.read(c)).rejects.toThrow('incomplete');
  body = { ...manifest(), tripId: id };
  await expect(documentsService.read(c)).rejects.toThrow('does not match');
});
it('blocks external, cross-order and cross-consignment manifest URLs, simulations and expired evidence', () => {
  expect(availableDocument(c, doc)).toBe(documentPath(c, 'E_POD', id));
  for (const change of [
    { downloadUrl: 'https://evil.test/pdf' },
    {
      downloadUrl: `/api/v1/trips/${c.tripId}/consignments/${id}/epod/${id}/pdf`,
    },
    { status: 'SIMULATED' as const, source: 'SIMULATION' as const },
    { expiresAt: '2020-01-01T00:00:00Z' },
  ])
    expect(availableDocument(c, { ...doc, ...change })).toBeNull();
});
it('uses authenticated no-store PDF requests and rejects JSON/HTML/unauthorized responses', async () => {
  let mode = 'pdf';
  server.use(
    http.get(`*${packetPath(c)}/pdf`, () =>
      mode === 'pdf'
        ? new HttpResponse('%PDF-test', {
            headers: { 'content-type': 'application/pdf' },
          })
        : mode === 'deny'
          ? HttpResponse.json({ error: { message: 'Denied' } }, { status: 403 })
          : new HttpResponse('<html>Sign in</html>', {
              headers: { 'content-type': 'text/html' },
            }),
    ),
  );
  expect((await documentsService.file(c, `${packetPath(c)}/pdf`)).type).toBe(
    'application/pdf',
  );
  mode = 'deny';
  await expect(
    documentsService.file(c, `${packetPath(c)}/pdf`),
  ).rejects.toThrow('(403)');
  mode = 'html';
  await expect(
    documentsService.file(c, `${packetPath(c)}/pdf`),
  ).rejects.toThrow('not a supported');
  await expect(
    documentsService.file(c, 'https://evil.test/pdf'),
  ).rejects.toThrow('does not match');
});
it('resolves party-supplied evidence only through its authorized endpoint and canonical signed Storage URL', async () => {
  const fetchSpy = vi.spyOn(globalThis, 'fetch');
  const path = documentPath(c, 'E_WAY_BILL', id)!;
  let signed = `https://aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/sign/eway/file.pdf?token=synthetic`;
  server.use(
    http.get(`*${path}`, () =>
      HttpResponse.json({ data: { signedReadUrl: signed } }),
    ),
    http.get(
      'https://aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/sign/eway/file.pdf',
      ({ request }) => {
        return new HttpResponse('%PDF-test', {
          headers: { 'content-type': 'application/pdf' },
        });
      },
    ),
  );
  expect((await documentsService.file(c, path, true)).type).toBe(
    'application/pdf',
  );
  expect(fetchSpy).toHaveBeenCalledWith(
    signed,
    expect.objectContaining({
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
    }),
  );
  fetchSpy.mockRestore();
  signed = 'https://evil.test/private?token=synthetic';
  await expect(documentsService.file(c, path, true)).rejects.toThrow(
    'could not be validated',
  );
});
