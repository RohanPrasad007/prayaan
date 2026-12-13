import type { PoolClient } from 'pg';
import { describe, expect, it, vi } from 'vitest';
import { releaseDirectBankOrder } from './direct-bank-release.js';

function database(
  goodsStatus: string,
  freightStatus = 'PAYEE_CONFIRMED',
  orderVersion = 1,
  secondSellerStatus?: string,
  platformCarrier?: string | null,
) {
  const query = vi.fn(async (sql: string, params?: unknown[]) => {
    if (sql.startsWith('select * from app.orders'))
      return {
        rows: [
          {
            id: 'order',
            status: 'PLACED',
            charges_minor: '0',
            goods_subtotal_minor: secondSellerStatus ? '150' : '100',
            version: 1,
            buyer_business_id: 'buyer',
          },
        ],
      };
    if (
      sql.includes('from app.consignments c') &&
      sql.includes('seller_consignment_count')
    )
      return {
        rowCount: secondSellerStatus ? 2 : 1,
        rows: [
          {
            id: 'cargo',
            seller_business_id: 'seller',
            seller_consignment_count: 1,
            goods_minor: '100',
            freight_estimate_id: 'quote',
            carrier_business_id:
              platformCarrier === undefined ? 'carrier' : platformCarrier,
            freight_source:
              platformCarrier === undefined
                ? 'CARRIER_QUOTE'
                : 'PLATFORM_TARIFF',
            freight_minor: '20',
          },
          ...(secondSellerStatus
            ? [
                {
                  id: 'cargo-2',
                  seller_business_id: 'seller-2',
                  seller_consignment_count: 1,
                  goods_minor: '50',
                  freight_estimate_id: 'quote-2',
                  carrier_business_id: 'carrier',
                  freight_minor: '10',
                },
              ]
            : []),
        ],
      };
    if (sql.includes('from app.direct_bank_instructions'))
      return {
        rows:
          params?.[0] === 'cargo-2'
            ? [
                {
                  purpose: 'GOODS',
                  status: secondSellerStatus,
                  payee_business_id: 'seller-2',
                  order_version: 1,
                  amount_minor: '50',
                },
                {
                  purpose: 'FREIGHT',
                  status: 'PAYEE_CONFIRMED',
                  payee_business_id: 'carrier',
                  order_version: 1,
                  amount_minor: '10',
                  freight_estimate_id: 'quote-2',
                },
              ]
            : [
                {
                  purpose: 'GOODS',
                  status: goodsStatus,
                  payee_business_id: 'seller',
                  order_version: orderVersion,
                  amount_minor: '100',
                },
                {
                  purpose: 'FREIGHT',
                  status: freightStatus,
                  payee_business_id: 'carrier',
                  order_version: 1,
                  amount_minor: '20',
                  freight_estimate_id: 'quote',
                },
              ],
      };
    if (sql.startsWith('update app.orders'))
      return { rows: [{ id: 'order', status: 'CONFIRMED' }] };
    if (sql.includes('insert into app.transport_requests'))
      return { rows: [{ id: 'request', owner_business_id: null }] };
    return { rows: [], rowCount: 0 };
  });
  return { client: { query } as unknown as PoolClient, query };
}

describe('direct-bank order release', () => {
  it('releases a platform-priced open job after seller credit, before a carrier is selected', async () => {
    const { client } = database(
      'PAYEE_CONFIRMED',
      'INSTRUCTED',
      1,
      undefined,
      null,
    );
    await expect(
      releaseDirectBankOrder(client, 'order', null),
    ).resolves.toMatchObject({ status: 'CONFIRMED', totalMinor: '120' });
  });
  it('still requires seller credit for an unbound platform price', async () => {
    const { client } = database(
      'PAYER_CLAIMED',
      'INSTRUCTED',
      1,
      undefined,
      null,
    );
    await expect(
      releaseDirectBankOrder(client, 'order', null),
    ).rejects.toMatchObject({ code: 'BANK_CREDIT_NOT_CONFIRMED' });
  });
  it('requires carrier credit once the platform price is bound to the winning fleet', async () => {
    const { client } = database(
      'PAYEE_CONFIRMED',
      'INSTRUCTED',
      1,
      undefined,
      'carrier',
    );
    await expect(
      releaseDirectBankOrder(client, 'order', null),
    ).rejects.toMatchObject({ code: 'BANK_CREDIT_NOT_CONFIRMED' });
  });
  it.each([
    'INSTRUCTED',
    'ACKNOWLEDGED',
    'PAYER_CLAIMED',
    'DISPUTED',
    'REVERSED',
  ])('does not release on a %s goods instruction', async (status) => {
    const { client, query } = database(status);
    await expect(
      releaseDirectBankOrder(client, 'order', null),
    ).rejects.toMatchObject({
      code: 'BANK_CREDIT_NOT_CONFIRMED',
    });
    expect(
      query.mock.calls.some(([sql]) => sql.startsWith('update app.orders')),
    ).toBe(false);
  });

  it('does not release a stale invoice revision', async () => {
    const { client } = database('PAYEE_CONFIRMED', 'PAYEE_CONFIRMED', 0);
    await expect(
      releaseDirectBankOrder(client, 'order', null),
    ).rejects.toMatchObject({
      code: 'BANK_CREDIT_NOT_CONFIRMED',
    });
  });

  it('does not treat one seller credit as payment for another seller', async () => {
    const { client } = database(
      'PAYEE_CONFIRMED',
      'PAYEE_CONFIRMED',
      1,
      'PAYER_CLAIMED',
    );
    await expect(
      releaseDirectBankOrder(client, 'order', null),
    ).rejects.toMatchObject({
      code: 'BANK_CREDIT_NOT_CONFIRMED',
    });
  });

  it('releases both seller consignments only after their separate credits', async () => {
    const { client, query } = database(
      'PAYEE_CONFIRMED',
      'PAYEE_CONFIRMED',
      1,
      'PAYEE_CONFIRMED',
    );
    await expect(
      releaseDirectBankOrder(client, 'order', null),
    ).resolves.toMatchObject({
      status: 'CONFIRMED',
      totalMinor: '180',
    });
    expect(
      query.mock.calls.filter(([sql]) =>
        sql.includes('insert into app.transport_requests'),
      ),
    ).toHaveLength(2);
  });

  it('releases only after seller and carrier confirmations', async () => {
    const { client, query } = database('PAYEE_CONFIRMED');
    await expect(
      releaseDirectBankOrder(client, 'order', null),
    ).resolves.toMatchObject({
      status: 'CONFIRMED',
      totalMinor: '120',
    });
    expect(
      query.mock.calls.some(([sql]) => sql.startsWith('update app.orders')),
    ).toBe(true);
    expect(
      query.mock.calls.some(([sql]) =>
        sql.includes('insert into app.transport_requests'),
      ),
    ).toBe(true);
  });
});
