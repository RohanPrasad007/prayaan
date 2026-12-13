import type { PoolClient } from 'pg';
import { afterEach, expect, it, vi } from 'vitest';
const { poolQuery, clientQuery } = vi.hoisted(() => ({
  poolQuery: vi.fn(),
  clientQuery: vi.fn(),
}));
vi.mock('../db.js', () => ({
  pool: { query: poolQuery },
  authPool: {},
  actorContext: {},
}));
vi.mock('../auth.js', () => ({ authForApp: vi.fn() }));
vi.mock('../observability.js', () => ({ reportUnexpected: vi.fn() }));
import { requireBusiness, type Actor } from '../http.js';
const actor: Actor = {
  userId: 'fixture-actor',
  sessionId: 'fixture-session',
  sessionCreatedAt: new Date(),
  appScope: 'vendor',
};
const client = { query: clientQuery } as unknown as Pick<PoolClient, 'query'>;
afterEach(() => vi.resetAllMocks());

it('keeps nontransaction authorization on the actor-scoped runtime pool', async () => {
  poolQuery.mockResolvedValue({ rowCount: 1 });
  await requireBusiness(actor, 'business', 'SELLER', true);
  expect(poolQuery.mock.calls[0]?.[1]).toEqual([
    'fixture-actor',
    'business',
    'SELLER',
    true,
    'VENDOR',
  ]);
  expect(clientQuery).not.toHaveBeenCalled();
});
it('uses only the supplied transaction client and preserves every authorization predicate', async () => {
  clientQuery.mockResolvedValue({ rowCount: 1 });
  poolQuery.mockRejectedValue(Error('No spare pool connection'));
  await requireBusiness(actor, 'business', 'SELLER', true, client);
  expect(clientQuery.mock.calls[0]?.[1]).toEqual([
    'fixture-actor',
    'business',
    'SELLER',
    true,
    'VENDOR',
  ]);
  expect(poolQuery).not.toHaveBeenCalled();
});
it.each(['fleet', 'driver', 'legacy'] as const)(
  'retains the %s app boundary with a transaction client',
  async (appScope) => {
    clientQuery.mockResolvedValue({ rowCount: 1 });
    await requireBusiness(
      { ...actor, appScope },
      'business',
      undefined,
      false,
      client,
    );
    expect(clientQuery.mock.calls[0]?.[1]).toEqual([
      'fixture-actor',
      'business',
      null,
      false,
      appScope === 'fleet'
        ? 'FLEET_OWNER'
        : appScope === 'driver'
          ? 'DRIVER'
          : null,
    ]);
  },
);
it('preserves the exact denial when the transaction query finds no authorized membership', async () => {
  clientQuery.mockResolvedValue({ rowCount: 0 });
  await expect(
    requireBusiness(actor, 'business', 'SELLER', true, client),
  ).rejects.toMatchObject({
    status: 403,
    code: 'FORBIDDEN',
    message: 'Business access denied',
  });
  expect(poolQuery).not.toHaveBeenCalled();
});
it('propagates transaction errors without retrying authorization outside the transaction', async () => {
  const failure = Error('Transaction failed');
  clientQuery.mockRejectedValue(failure);
  await expect(
    requireBusiness(actor, 'business', undefined, false, client),
  ).rejects.toBe(failure);
  expect(poolQuery).not.toHaveBeenCalled();
});
