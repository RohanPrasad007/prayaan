// @vitest-environment node
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import {
  bankMutation,
  bankService,
  bankLabels,
  type BankInstruction,
} from './service';
const identity = vi.hoisted(() => ({ id: 'controlled-account-a' }));
vi.mock('@/lib/api-client', async (original) => ({
  ...(await original<typeof import('@/lib/api-client')>()),
  getAuthUser: () => ({ userId: identity.id }),
}));
const values = new Map<string, string>();
const browserStorage = {
  getItem: (k: string) => values.get(k) ?? null,
  setItem: (k: string, v: string) => values.set(k, v),
  removeItem: (k: string) => values.delete(k),
};
const server = setupServer();
beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  values.clear();
  identity.id = 'controlled-account-a';
});
afterAll(() => server.close());

it.each([
  'IDEMPOTENCY_ACCESS_CHANGED',
  'REQUEST_RECONCILIATION_REQUIRED',
  'REQUEST_IN_PROGRESS',
])('preserves the bank attempt through %s', async (code) => {
  vi.stubGlobal('localStorage', browserStorage);
  const keys: string[] = [];
  let pending = true;
  server.use(
    http.post('*/reconcile-bank-action', ({ request }) => {
      keys.push(request.headers.get('idempotency-key')!);
      return pending
        ? HttpResponse.json(
            { error: { code, message: 'Check the saved resource' } },
            { status: 409 },
          )
        : HttpResponse.json({ data: { saved: true } });
    }),
  );
  await expect(
    bankMutation('controlled-reconciliation', '/reconcile-bank-action', {
      note: 'controlled',
    }),
  ).rejects.toMatchObject({ code });
  pending = false;
  expect(
    await bankMutation('controlled-reconciliation', '/reconcile-bank-action', {
      note: 'controlled',
    }),
  ).toEqual({ saved: true });
  expect(keys[1]).toBe(keys[0]);
});
const buyer = '20000000-0000-4000-8000-000000000001',
  seller = '20000000-0000-4000-8000-000000000002',
  cargo = '20000000-0000-4000-8000-000000000003',
  id = '20000000-0000-4000-8000-000000000004';
const context = {
  businessId: buyer,
  buyerBusinessId: buyer,
  sellerBusinessId: seller,
  consignmentId: cargo,
};
const instruction: BankInstruction = {
  id,
  consignmentId: cargo,
  purpose: 'GOODS',
  paymentReference: 'VT-CONTROLLED',
  status: 'ACKNOWLEDGED',
  amountMinor: '100001',
  currency: 'INR',
  payerBusinessId: buyer,
  payeeBusinessId: seller,
  orderVersion: 2,
  freightEstimateId: null,
  beneficiary: {
    version: 3,
    accountHolder: 'Controlled account holder',
    accountNumber: '123456789012',
    accountLast4: '9012',
    ifsc: 'TEST0123456',
  },
  claimedUtr: null,
  claimedAmountMinor: null,
  confirmedAmountMinor: null,
  createdAt: '2026-12-11T00:00:00Z',
  updatedAt: '2026-12-11T00:00:00Z',
};
it('keeps an unknown financial outcome idempotent across reload without storing bank data or UTR', async () => {
  vi.stubGlobal('localStorage', browserStorage);
  let fail = true;
  const keys: string[] = [];
  const body = {
    accountNumber: '123456789012',
    utr: 'CONTROLLEDUTR123',
    note: 'Private sentinel bank note',
  };
  server.use(
    http.post('*/controlled-bank-action', ({ request }) => {
      keys.push(request.headers.get('Idempotency-Key')!);
      return fail
        ? HttpResponse.error()
        : HttpResponse.json({ data: { saved: true } });
    }),
  );
  await expect(
    bankMutation(buyer, '/controlled-bank-action', body),
  ).rejects.toThrow();
  expect([...values.keys()].join()).toMatch(/^vt_bank_attempt:[a-f0-9]{64}$/);
  const stored = [...values.entries()].flat().join();
  expect(stored).not.toContain(body.accountNumber);
  expect(stored).not.toContain(body.utr);
  expect(stored).not.toContain(body.note);
  vi.resetModules();
  const reloaded = await import('./service');
  await expect(
    reloaded.bankMutation(buyer, '/controlled-bank-action', body),
  ).rejects.toThrow();
  expect(keys[1]).toBe(keys[0]);
  identity.id = 'controlled-account-b';
  await expect(
    reloaded.bankMutation(buyer, '/controlled-bank-action', body),
  ).rejects.toThrow();
  expect(keys[2]).not.toBe(keys[0]);
  identity.id = 'controlled-account-a';
  fail = false;
  expect(
    await reloaded.bankMutation(buyer, '/controlled-bank-action', body),
  ).toEqual({ saved: true });
  expect(keys[3]).toBe(keys[0]);
});
it('fails before transmission when secure hashing is absent or account changes during hashing', async () => {
  vi.stubGlobal('localStorage', browserStorage);
  vi.stubGlobal('crypto', {});
  await expect(
    bankMutation(buyer, '/never-transmit', { accountNumber: '123456789012' }),
  ).rejects.toThrow('HTTPS');
  expect(values.size).toBe(0);
  vi.unstubAllGlobals();
  vi.spyOn(crypto.subtle, 'digest').mockImplementation(async () => {
    identity.id = 'changed-account';
    return new ArrayBuffer(32);
  });
  await expect(bankMutation(buyer, '/never-transmit', {})).rejects.toThrow(
    'Account changed',
  );
});
it('requests the selected business only and rejects mismatched cargo, payer and Seller goods', async () => {
  let selected = '';
  server.use(
    http.get(
      '*/api/v1/consignments/:cargo/bank-instructions',
      ({ request }) => {
        selected = new URL(request.url).searchParams.get('businessId') ?? '';
        return HttpResponse.json({ data: [instruction] });
      },
    ),
  );
  expect(await bankService.read(context)).toEqual([instruction]);
  expect(selected).toBe(buyer);
  for (const override of [
    { consignmentId: buyer },
    { payerBusinessId: seller },
    { payeeBusinessId: buyer },
  ]) {
    server.use(
      http.get('*/api/v1/consignments/:cargo/bank-instructions', () =>
        HttpResponse.json({ data: [{ ...instruction, ...override }] }),
      ),
    );
    await expect(bankService.read(context)).rejects.toThrow('does not match');
  }
  expect(bankLabels.PAYER_CLAIMED).toContain('NOT confirmed');
  expect(bankLabels.PAYEE_CONFIRMED).toContain('not independently');
});
it('pins beneficiary revision and confirms owner-only readback instead of treating a write as bank verification', async () => {
  let body: unknown;
  server.use(
    http.put(
      `*/api/v1/businesses/${seller}/bank-beneficiary`,
      async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          data: { businessId: seller, version: 4, accountLast4: '9012' },
        });
      },
    ),
    http.get(`*/api/v1/businesses/${seller}/bank-beneficiary`, () =>
      HttpResponse.json({
        data: {
          businessId: seller,
          version: 4,
          accountHolder: 'Controlled account holder',
          accountNumber: '123456789012',
          ifsc: 'TEST0123456',
          updatedAt: new Date().toISOString(),
        },
      }),
    ),
  );
  await bankService.saveBeneficiary(
    seller,
    {
      accountHolder: 'Controlled account holder',
      accountNumber: '123456789012',
      ifsc: 'test0123456',
    },
    3,
  );
  expect(body).toMatchObject({ expectedVersion: 3, ifsc: 'TEST0123456' });
  server.use(
    http.get(`*/api/v1/businesses/${seller}/bank-beneficiary`, () =>
      HttpResponse.json(
        { error: { code: 'BANK_BENEFICIARY_MISSING', message: 'Missing' } },
        { status: 404 },
      ),
    ),
  );
  expect(await bankService.beneficiary(seller)).toBeNull();
  server.use(
    http.get(`*/api/v1/businesses/${seller}/bank-beneficiary`, () =>
      HttpResponse.json(
        { error: { code: 'FORBIDDEN', message: 'Owner required' } },
        { status: 403 },
      ),
    ),
  );
  await expect(bankService.beneficiary(seller)).rejects.toThrow(
    'Owner required',
  );
});
it('preserves exact bank action payload and refuses a fake paid receipt', async () => {
  let body: unknown;
  server.use(
    http.post(`*/api/v1/bank-instructions/${id}/claim`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ data: { id, status: 'PAYER_CLAIMED' } });
    }),
  );
  const input = {
    utr: 'CONTROLLEDUTR',
    amountMinor: '100001',
    paidAt: new Date(Date.now() - 60_000).toISOString(),
  };
  await bankService.action(context, instruction, 'claim', input);
  expect(body).toEqual(input);
  server.use(
    http.post(`*/api/v1/bank-instructions/${id}/claim`, () =>
      HttpResponse.json({ data: { id, status: 'PAID' } }),
    ),
  );
  await expect(
    bankService.action(context, instruction, 'claim', input),
  ).rejects.toThrow('receipt');
});
it('transfers receipt using canonical private same-instruction multipart without session credentials', async () => {
  const file = new File(['synthetic receipt'], 'receipt.pdf', {
      type: 'application/pdf',
    }),
    storagePath = `payments/${id}/controlled-actor/file.pdf`,
    url = `https://aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/upload/sign/private/${storagePath}?token=synthetic`;
  server.use(
    http.post(`*/api/v1/bank-instructions/${id}/receipt-upload-intents`, () =>
      HttpResponse.json({
        data: {
          storagePath,
          signedUploadUrl: url,
          mimeType: file.type,
          sizeBytes: file.size,
        },
      }),
    ),
    http.put(url.split('?')[0], async ({ request }) => {
      const form = await request.formData();
      expect((form.get('') as File).size).toBe(file.size);
      expect(request.headers.get('x-upsert')).toBe('false');
      return HttpResponse.json({ Key: storagePath });
    }),
  );
  const spy = vi.spyOn(globalThis, 'fetch');
  const intent = await bankService.receiptIntent(context, instruction, file);
  await bankService.upload(context, instruction, intent, file);
  expect(spy).toHaveBeenCalledWith(
    url,
    expect.objectContaining({ credentials: 'omit', redirect: 'error' }),
  );
  await expect(
    bankService.upload(
      context,
      instruction,
      { ...intent, storagePath: `payments/${buyer}/wrong.pdf` },
      file,
    ),
  ).rejects.toThrow('context');
});
it('downloads payer evidence only through authorized endpoint and bound private URL', async () => {
  const url = `https://aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/sign/private/payments/${id}/actor/file.pdf?token=synthetic`;
  server.use(
    http.get(`*/api/v1/bank-instructions/${id}/receipt`, () =>
      HttpResponse.json({ data: { signedReadUrl: url } }),
    ),
    http.get(
      url.split('?')[0],
      () =>
        new HttpResponse('synthetic', {
          headers: { 'content-type': 'application/pdf' },
        }),
    ),
  );
  expect((await bankService.receipt(context, instruction)).type).toBe(
    'application/pdf',
  );
  server.use(
    http.get(`*/api/v1/bank-instructions/${id}/receipt`, () =>
      HttpResponse.json({
        data: { signedReadUrl: 'https://example.invalid/private' },
      }),
    ),
  );
  await expect(bankService.receipt(context, instruction)).rejects.toThrow(
    'validated',
  );
});

it('stops a stale business action during hashing and prevents old-scope beneficiary readback after a successful write', async () => {
  let active = true,
    writes = 0,
    reads = 0;
  vi.spyOn(crypto.subtle, 'digest').mockImplementation(async () => {
    active = false;
    return new ArrayBuffer(32);
  });
  await expect(
    bankMutation(buyer, '/must-not-send', {}, 'POST', () => active),
  ).rejects.toThrow('Business or account changed');
  vi.restoreAllMocks();
  active = true;
  server.use(
    http.put(`*/api/v1/businesses/${seller}/bank-beneficiary`, () => {
      writes++;
      active = false;
      return HttpResponse.json({
        data: { businessId: seller, version: 4, accountLast4: '9012' },
      });
    }),
    http.get(`*/api/v1/businesses/${seller}/bank-beneficiary`, () => {
      reads++;
      return HttpResponse.json({ data: {} });
    }),
  );
  await expect(
    bankService.saveBeneficiary(
      seller,
      {
        accountHolder: 'Controlled account holder',
        accountNumber: '123456789012',
        ifsc: 'TEST0123456',
      },
      3,
      () => active,
    ),
  ).rejects.toThrow('Business or account changed');
  expect(writes).toBe(1);
  expect(reads).toBe(0);
});

it('pins exact bank freight price consent and refuses an unconfirmed acceptance receipt', async () => {
  const orderId = '20000000-0000-4000-8000-000000000005';
  const price = {
    orderId,
    status: 'PLACED',
    orderVersion: 2,
    goodsSubtotalMinor: '100001',
    freightTotalMinor: '25000',
    totalMinor: '125001',
    missingFreightConsignmentIds: [],
    freightByConsignment: [
      {
        consignmentId: cargo,
        estimateId: id,
        state: 'ESTIMATED' as const,
        amountMinor: '25000',
      },
    ],
  };
  let body: unknown;
  server.use(
    http.get(`*/api/v1/orders/${orderId}/payment-readiness`, () =>
      HttpResponse.json({ data: price }),
    ),
    http.post(
      `*/api/v1/orders/${orderId}/accept-freight`,
      async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ data: { id: orderId, version: 3 } });
      },
    ),
  );
  expect(await bankService.price(orderId)).toEqual(price);
  await bankService.acceptPrice(buyer, price);
  expect(body).toEqual({
    estimateIds: [id],
    expectedOrderVersion: 2,
    expectedTotalMinor: '125001',
  });
  server.use(
    http.post(`*/api/v1/orders/${orderId}/accept-freight`, () =>
      HttpResponse.json({ data: { id: orderId, version: 2 } }),
    ),
  );
  await expect(bankService.acceptPrice(buyer, price)).rejects.toThrow(
    'unconfirmed',
  );
});
