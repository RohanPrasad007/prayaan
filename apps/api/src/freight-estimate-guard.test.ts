import type { PoolClient } from 'pg';
import { expect, it, vi } from 'vitest';
import {
  requirePlacedFreightOrder,
  requireQuotableFreightOrder,
} from './freight-estimate-guard.js';

it('rejects a payment transition observed after an earlier quote precheck', async () => {
  const query = vi.fn(async () => ({ rows: [{ status: 'CONFIRMED' }] }));
  await expect(
    requirePlacedFreightOrder({ query } as unknown as PoolClient, 'order-id'),
  ).rejects.toMatchObject({ status: 409, code: 'INVALID_ORDER_STATE' });
  expect(query).toHaveBeenCalledWith(
    'select status from app.orders where id=$1 for update',
    ['order-id'],
  );
});

it('allows quote insertion while the order row remains locked and placed', async () => {
  const query = vi.fn(async () => ({ rows: [{ status: 'PLACED' }] }));
  await expect(
    requirePlacedFreightOrder({ query } as unknown as PoolClient, 'order-id'),
  ).resolves.toBeUndefined();
});

it('allows carrier invitations after advance and trip planning until pickup begins', async () => {
  const query = vi
    .fn()
    .mockResolvedValueOnce({ rows: [{ status: 'CONFIRMED' }] })
    .mockResolvedValueOnce({ rows: [{ started: false }] });
  await expect(
    requireQuotableFreightOrder({ query } as unknown as PoolClient, 'order-id'),
  ).resolves.toBeUndefined();
  expect(query).toHaveBeenCalledTimes(2);
});

it('blocks carrier invitations once pickup handover begins', async () => {
  const query = vi
    .fn()
    .mockResolvedValueOnce({ rows: [{ status: 'CONFIRMED' }] })
    .mockResolvedValueOnce({ rows: [{ started: true }] });
  await expect(
    requireQuotableFreightOrder({ query } as unknown as PoolClient, 'order-id'),
  ).rejects.toMatchObject({ status: 409, code: 'PICKUP_STARTED' });
});
