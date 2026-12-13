// @vitest-environment node
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import {
  billCondition,
  billFields,
  checkFile,
  ewayService,
  type EwayRecord,
} from './service';
const server = setupServer();
beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());
const cargo = '10000000-0000-4000-8000-000000000001',
  seller = '10000000-0000-4000-8000-000000000002',
  buyer = '10000000-0000-4000-8000-000000000003',
  bill = '10000000-0000-4000-8000-000000000004';
const context = {
    consignmentId: cargo,
    sellerBusinessId: seller,
    buyerBusinessId: buyer,
  },
  path = `*/api/v1/consignments/${cargo}/eway`;
const fields = {
  billNumber: '123456789012',
  invoiceReference: 'CONTROLLED-PORTAL-RECORD',
  issuedAt: new Date(Date.now() - 60_000).toISOString(),
  validUntil: new Date(Date.now() + 86_400_000).toISOString(),
  vehicleNumber: 'GJ01AB1234',
};
const base: EwayRecord = {
  ...context,
  consignmentStatus: 'PLANNED',
  pickupStarted: false,
  gateEnabled: false,
  assignedVehicles: ['GJ01AB1234'],
  generators: [{ businessId: seller, role: 'SELLER', name: 'Seller' }],
  decision: {
    applicability: 'REQUIRED',
    version: 2,
    generator_business_id: seller,
    generator_role: 'SELLER',
    generator_identifier: 'TEST-ID',
    reason: 'Controlled test reason',
  },
  bills: [],
  events: [],
  notice: 'Not government verified',
};
const summary = {
  id: bill,
  decision_version: 2,
  bill_number: fields.billNumber,
  invoice_reference: fields.invoiceReference,
  issued_at: fields.issuedAt,
  valid_until: fields.validUntil,
  vehicle_number: fields.vehicleNumber,
  status: 'MANUALLY_REVIEWED' as const,
  submitted_by: 'submitter',
  reviewed_by: 'reviewer',
  review_note: 'Controlled human review',
  reviewed_at: fields.issuedAt,
  created_at: fields.issuedAt,
};
it('rejects cross-cargo context and does not infer a version on an undecided response', async () => {
  server.use(http.get(path, () => HttpResponse.json({ data: base })));
  expect((await ewayService.read(context)).decision.version).toBe(2);
  server.use(
    http.get(path, () =>
      HttpResponse.json({ data: { ...base, consignmentId: buyer } }),
    ),
  );
  await expect(ewayService.read(context)).rejects.toThrow('does not match');
  server.use(
    http.get(path, () =>
      HttpResponse.json({
        data: { ...base, decision: { applicability: 'REQUIRED' } },
      }),
    ),
  );
  await expect(ewayService.read(context)).rejects.toThrow('does not match');
});
it('pins decision revision and sends explicit generator data while surfacing permission failure', async () => {
  let body: unknown;
  server.use(
    http.put(`${path}/decision`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({
        data: { consignment_id: cargo, applicability: 'REQUIRED', version: 3 },
      });
    }),
  );
  const input = {
    applicability: 'REQUIRED' as const,
    reason: 'A controlled reason',
    expectedVersion: 2,
    generatorBusinessId: seller,
    generatorRole: 'SELLER' as const,
    generatorIdentifier: 'TEST-ID',
  };
  await ewayService.decide(context, input);
  expect(body).toEqual(input);
  server.use(
    http.put(`${path}/decision`, () =>
      HttpResponse.json(
        { error: { code: 'FORBIDDEN', message: 'Seller owner required' } },
        { status: 403 },
      ),
    ),
  );
  await expect(ewayService.decide(context, input)).rejects.toThrow(
    'Seller owner required',
  );
});
it('uploads only to the canonical cargo signed endpoint without session credentials, then explicitly completes', async () => {
  const signed = `https://aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/upload/sign/private/documents/eway/${cargo}/controlled.pdf?token=synthetic`;
  const file = new File(['controlled synthetic fixture'], 'controlled.pdf', {
    type: 'application/pdf',
  });
  let metadata: Record<string, unknown> = {},
    uploadCount = 0,
    completeCount = 0;
  server.use(
    http.post(`${path}/upload-intents`, async ({ request }) => {
      metadata = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({
        data: {
          billId: bill,
          signedUploadUrl: signed,
          status: 'UPLOAD_PENDING',
        },
      });
    }),
    http.put(signed.split('?')[0], async ({ request }) => {
      uploadCount++;
      expect(request.headers.get('authorization')).toBeNull();
      expect(request.headers.get('x-upsert')).toBe('false');
      const form = await request.formData();
      expect(form.get('cacheControl')).toBe('0');
      expect((form.get('') as File).size).toBe(file.size);
      return HttpResponse.json({ Key: 'controlled' });
    }),
    http.post(`${path}/${bill}/complete`, () => {
      completeCount++;
      return HttpResponse.json({
        data: {
          billId: bill,
          status: 'PARTY_SUPPLIED',
          officiallyVerified: false,
        },
      });
    }),
  );
  const fetchSpy = vi.spyOn(globalThis, 'fetch');
  const intent = await ewayService.intent(context, fields, file, 2);
  expect(metadata).toMatchObject({
    expectedDecisionVersion: 2,
    mimeType: 'application/pdf',
    sizeBytes: file.size,
  });
  expect(completeCount).toBe(0);
  await ewayService.upload(context, intent, file);
  expect(uploadCount).toBe(1);
  expect(fetchSpy).toHaveBeenCalledWith(
    signed,
    expect.objectContaining({ credentials: 'omit', redirect: 'error' }),
  );
  expect(completeCount).toBe(0);
  await ewayService.complete(context, bill);
  expect(completeCount).toBe(1);
});
it('refuses another host or shipment upload URL, invalid files and false official completion receipts', async () => {
  const file = new File(['fixture'], 'bill.pdf', { type: 'application/pdf' });
  server.use(
    http.post(`${path}/upload-intents`, () =>
      HttpResponse.json({
        data: {
          billId: bill,
          status: 'UPLOAD_PENDING',
          signedUploadUrl: 'https://example.invalid/steal?token=synthetic',
        },
      }),
    ),
  );
  await expect(ewayService.intent(context, fields, file, 2)).rejects.toThrow(
    'validated',
  );
  await expect(
    ewayService.upload(
      context,
      {
        billId: bill,
        status: 'UPLOAD_PENDING',
        signedUploadUrl: `https://aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/upload/sign/private/documents/eway/${buyer}/other.pdf?token=synthetic`,
      },
      file,
    ),
  ).rejects.toThrow('context');
  expect(() =>
    checkFile(new File([], 'empty.pdf', { type: 'application/pdf' })),
  ).toThrow('nonempty');
  expect(() =>
    checkFile(new File(['bad'], 'bad.html', { type: 'text/html' })),
  ).toThrow('nonempty');
  expect(
    billFields.safeParse({ ...fields, validUntil: fields.issuedAt }).success,
  ).toBe(false);
  server.use(
    http.post(`${path}/${bill}/complete`, () =>
      HttpResponse.json({
        data: {
          billId: bill,
          status: 'PARTY_SUPPLIED',
          officiallyVerified: true,
        },
      }),
    ),
  );
  await expect(ewayService.complete(context, bill)).rejects.toThrow('receipt');
});
it('keeps expired, superseded, cancelled, pending and mismatched evidence from implying readiness', () => {
  expect(billCondition(base, summary)).toContain('server still rechecks');
  expect(
    billCondition(base, { ...summary, valid_until: new Date(0).toISOString() }),
  ).toContain('EXPIRED');
  expect(billCondition(base, { ...summary, decision_version: 1 })).toContain(
    'historical',
  );
  expect(billCondition(base, { ...summary, status: 'CANCELLED' })).toBe(
    'CANCELLED',
  );
  expect(
    billCondition(base, { ...summary, status: 'PARTY_SUPPLIED' }),
  ).toContain('review pending');
  expect(
    billCondition({ ...base, assignedVehicles: ['MH01AA1234'] }, summary),
  ).toContain('MISMATCH');
  expect(billCondition({ ...base, assignedVehicles: [] }, summary)).toContain(
    'not yet available',
  );
});
it('downloads private supported evidence only from the same cargo and records a reported cancellation reason', async () => {
  const signed = `https://aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/sign/private/documents/eway/${cargo}/file.pdf?token=synthetic`;
  let reason: unknown;
  server.use(
    http.get(`${path}/${bill}/download`, () =>
      HttpResponse.json({ data: { signedReadUrl: signed } }),
    ),
    http.get(signed.split('?')[0], ({ request }) => {
      return new HttpResponse('controlled fixture', {
        headers: { 'content-type': 'application/pdf' },
      });
    }),
    http.post(`${path}/${bill}/cancel`, async ({ request }) => {
      reason = await request.json();
      return HttpResponse.json({ data: { billId: bill, status: 'CANCELLED' } });
    }),
  );
  expect((await ewayService.file(context, bill)).type).toBe('application/pdf');
  await ewayService.cancel(context, bill, 'Portal user reported cancellation');
  expect(reason).toEqual({ reason: 'Portal user reported cancellation' });
  server.use(
    http.get(`${path}/${bill}/download`, () =>
      HttpResponse.json({
        data: { signedReadUrl: signed.replace(cargo, buyer) },
      }),
    ),
  );
  await expect(ewayService.file(context, bill)).rejects.toThrow(
    'does not match',
  );
});
