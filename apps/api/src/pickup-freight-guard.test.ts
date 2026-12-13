import type { PoolClient } from 'pg';
import { expect, it, vi } from 'vitest';
import {
  requireDriverPickupFreight,
  requirePickupFreight,
} from './pickup-freight-guard.js';

it('locks and accepts an order with current freight before pickup', async () => {
  const query = vi.fn().mockResolvedValue({ rows: [{ ready: true }] });
  await expect(
    requirePickupFreight({ query } as unknown as PoolClient, 'consignment-id'),
  ).resolves.toBeUndefined();
  expect(query).toHaveBeenCalledWith(
    'select app.lock_pickup_freight_ready($1) as ready',
    ['consignment-id'],
  );
});

it.each([false, null, undefined])(
  'rejects unaccepted freight (%s)',
  async (ready) => {
    const query = vi.fn().mockResolvedValue({ rows: [{ ready }] });
    await expect(
      requirePickupFreight(
        { query } as unknown as PoolClient,
        'consignment-id',
      ),
    ).rejects.toMatchObject({ status: 409, code: 'FREIGHT_NOT_ACCEPTED' });
  },
);

it('uses the driver-scoped order lock for loading and departure', async () => {
  const query = vi.fn().mockResolvedValue({ rows: [{ ready: true }] });
  await expect(
    requireDriverPickupFreight(
      { query } as unknown as PoolClient,
      'trip-id',
      'consignment-id',
    ),
  ).resolves.toBeUndefined();
  expect(query).toHaveBeenCalledWith(
    'select app.lock_driver_pickup_freight_ready($1,$2) as ready',
    ['trip-id', 'consignment-id'],
  );
});

it('does not permit driver pickup without current accepted freight', async () => {
  const query = vi.fn().mockResolvedValue({ rows: [{ ready: false }] });
  await expect(
    requireDriverPickupFreight(
      { query } as unknown as PoolClient,
      'trip-id',
      'consignment-id',
    ),
  ).rejects.toMatchObject({ status: 409, code: 'FREIGHT_NOT_ACCEPTED' });
});

it('blocks pickup after a direct-bank dispute or reversal', async () => {
  const query = vi
    .fn()
    .mockResolvedValueOnce({ rows: [{ ready: true }] })
    .mockResolvedValueOnce({ rows: [{ ready: false }] });
  await expect(
    requirePickupFreight({ query } as unknown as PoolClient, 'consignment-id'),
  ).rejects.toMatchObject({ status: 409, code: 'BANK_CREDIT_NOT_CONFIRMED' });
  expect(query).toHaveBeenLastCalledWith(
    'select app.direct_bank_pickup_ready($1) as ready',
    ['consignment-id'],
  );
});
