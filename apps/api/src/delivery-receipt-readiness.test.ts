import { expect, it, vi } from 'vitest';
import type { Pool } from 'pg';
import { requireDeliveryReceiptReady } from './delivery-receipt-readiness.js';
it.each([false, null, undefined])(
  'blocks receipt codes when readiness is %s',
  async (ready) => {
    const query = vi.fn().mockResolvedValue({ rows: [{ ready }] });
    await expect(
      requireDeliveryReceiptReady(
        { query } as unknown as Pool,
        'trip',
        'cargo',
      ),
    ).rejects.toMatchObject({
      status: 409,
      code: 'DELIVERY_EVIDENCE_NOT_READY',
    });
    expect(query).toHaveBeenCalledWith(expect.any(String), ['trip', 'cargo']);
  },
);
it('blocks an empty result instead of inferring readiness', async () => {
  const query = vi.fn().mockResolvedValue({ rows: [] });
  await expect(
    requireDeliveryReceiptReady({ query } as unknown as Pool, 'trip', 'cargo'),
  ).rejects.toMatchObject({ code: 'DELIVERY_EVIDENCE_NOT_READY' });
});
it('accepts only explicit readiness and scopes legacy checks to all trip cargo', async () => {
  const query = vi.fn().mockResolvedValue({ rows: [{ ready: true }] });
  await expect(
    requireDeliveryReceiptReady({ query } as unknown as Pool, 'trip'),
  ).resolves.toBeUndefined();
  expect(query).toHaveBeenCalledWith(expect.any(String), ['trip', null]);
});
