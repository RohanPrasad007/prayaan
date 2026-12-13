import type { PoolClient } from 'pg';
import { expect, it, vi } from 'vitest';
import { requireSellerDispatchCredit } from '../seller-dispatch-credit.js';
function setup(credit?: Record<string, unknown>, legacy = false) {
  const query = vi.fn(async (sql: string) => {
    if (sql.includes('from app.consignments c'))
      return {
        rows: [
          {
            order_id: 'order',
            seller_business_id: 'seller',
            buyer_business_id: 'buyer',
            goods_minor: '100',
            version: 4,
          },
        ],
        rowCount: 1,
      };
    if (sql.includes('from app.direct_bank_instructions'))
      return {
        rows: credit
          ? [
              {
                status: 'PAYEE_CONFIRMED',
                payer_business_id: 'buyer',
                payee_business_id: 'seller',
                amount_minor: '100',
                order_version: 1,
                ...credit,
              },
            ]
          : [],
        rowCount: credit ? 1 : 0,
      };
    if (sql.includes('order_payment_records'))
      return { rows: legacy ? [{}] : [], rowCount: legacy ? 1 : 0 };
    throw Error('Unexpected SQL');
  });
  return { client: { query } as unknown as PoolClient, query };
}
it('accepts full goods credit that the payee confirmed before order release, without requiring a simulated receipt', async () => {
  const { client, query } = setup({});
  await expect(
    requireSellerDispatchCredit(client, 'cargo'),
  ).resolves.toBeUndefined();
  expect(
    query.mock.calls.some(([s]) => s.includes('order_payment_records')),
  ).toBe(false);
});
it.each([
  { status: 'PAYER_CLAIMED' },
  { status: 'DISPUTED' },
  { status: 'REVERSED' },
  { status: 'VOIDED' },
  { payee_business_id: 'another-seller' },
  { payer_business_id: 'another-buyer' },
  { amount_minor: '99' },
  { order_version: 4 },
  { order_version: 5 },
])(
  'rejects invalid or stale goods credit %j even with a legacy receipt',
  async (credit) => {
    const { client } = setup(credit, true);
    await expect(
      requireSellerDispatchCredit(client, 'cargo'),
    ).rejects.toMatchObject({ code: 'BANK_CREDIT_NOT_CONFIRMED' });
  },
);
it('does not permit a released-looking order without actual ledger evidence', async () => {
  const { client } = setup();
  await expect(
    requireSellerDispatchCredit(client, 'cargo'),
  ).rejects.toMatchObject({ code: 'ADVANCE_REQUIRED' });
});
it('preserves the explicitly legacy simulated advance compatibility path only when no direct-bank history exists', async () => {
  const { client } = setup(undefined, true);
  await expect(
    requireSellerDispatchCredit(client, 'cargo'),
  ).resolves.toBeUndefined();
});
