import { expect, it, vi } from 'vitest';
import type { PoolClient } from 'pg';
import { replaceLotPacking } from './lot-packing.js';
const lot = { id: 'lot', seller_business_id: 'seller', unit_code: 'KG' };
const link = { profileId: 'profile', profileVersion: 1, isDefault: true };
function client(previous: unknown[], profile: object = {}) {
  return {
    query: vi.fn(async (sql: string) => ({
      rows: sql.startsWith('select profile_id')
        ? previous
        : sql.startsWith('select id,')
          ? [
              {
                id: 'profile',
                seller_business_id: 'seller',
                sale_unit_code: 'KG',
                current_version: 3,
                ...profile,
              },
            ]
          : [],
    })),
  };
}
it('retains an already linked valid older version without silently upgrading it', async () => {
  const db = client([{ profile_id: 'profile', profile_version: 1 }]);
  await replaceLotPacking(db as unknown as PoolClient, lot, [link], 'actor');
  expect(db.query).toHaveBeenLastCalledWith(
    expect.stringContaining('insert into'),
    ['lot', 'seller', 'KG', 'profile', 1, true, 'actor'],
  );
});
it('requires current version for new/revised bindings and does not mutate on stale selection', async () => {
  const db = client([]);
  await expect(
    replaceLotPacking(db as unknown as PoolClient, lot, [link], 'actor'),
  ).rejects.toMatchObject({ code: 'PACKING_PROFILE_UNAVAILABLE' });
  expect(db.query.mock.calls.every(([sql]) => sql.startsWith('select'))).toBe(
    true,
  );
  await replaceLotPacking(
    db as unknown as PoolClient,
    lot,
    [{ ...link, profileVersion: 3 }],
    'actor',
  );
});
it.each([
  { seller_business_id: 'outsider' },
  { sale_unit_code: 'BAG' },
  { id: 'missing' },
])(
  'does not let an old link bypass ownership/unit/availability checks %j',
  async (profile) => {
    const db = client([{ profile_id: 'profile', profile_version: 1 }], profile);
    await expect(
      replaceLotPacking(db as unknown as PoolClient, lot, [link], 'actor'),
    ).rejects.toMatchObject({ code: 'PACKING_PROFILE_UNAVAILABLE' });
    expect(db.query.mock.calls.every(([sql]) => sql.startsWith('select'))).toBe(
      true,
    );
  },
);
