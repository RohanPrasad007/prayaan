import { describe, expect, it, vi } from 'vitest';
import type { PoolClient } from 'pg';
import { requireEwayForPickup } from './eway-gate.js';

function database(
  decision: unknown,
  bill: unknown,
  vehicle: unknown,
): PoolClient {
  const rows = [decision, bill, vehicle];
  // Query responses are deliberately sequential: decision, bill, vehicle.
  let index = 0;
  return {
    query: vi.fn(async () => {
      const value = rows[index++];
      return { rows: value ? [value] : [] };
    }),
  } as unknown as PoolClient;
}

describe('e-way pickup boundary', () => {
  it('requires a new decision when a destination correction invalidated earlier evidence', async () => {
    await expect(
      requireEwayForPickup(
        database(
          { applicability: 'UNDECIDED', version: 2 },
          { bill_number: '123456789012' },
          null,
        ),
        'cargo',
        'trip',
      ),
    ).rejects.toMatchObject({ code: 'EWAY_UNDECIDED' });
  });
  it('rejects an undecided consignment', async () => {
    await expect(
      requireEwayForPickup(database(null, null, null), 'cargo', 'trip'),
    ).rejects.toMatchObject({ code: 'EWAY_UNDECIDED' });
  });
  it('allows an explicit not-required decision without a bill', async () => {
    await expect(
      requireEwayForPickup(
        database({ applicability: 'NOT_REQUIRED' }, null, null),
        'cargo',
        'trip',
      ),
    ).resolves.toBeUndefined();
  });
  it('rejects a missing reviewed current bill', async () => {
    await expect(
      requireEwayForPickup(
        database({ applicability: 'REQUIRED', version: 2 }, null, null),
        'cargo',
        'trip',
      ),
    ).rejects.toMatchObject({ code: 'EWAY_REQUIRED' });
  });
  it('rejects a vehicle mismatch even for a reviewed bill', async () => {
    await expect(
      requireEwayForPickup(
        database(
          { applicability: 'REQUIRED', version: 2 },
          { bill_number: '123456789012', vehicle_number: 'GJ01AB1234' },
          { registration_number: 'GJ01AB9999' },
        ),
        'cargo',
        'trip',
      ),
    ).rejects.toMatchObject({ code: 'EWAY_VEHICLE_MISMATCH' });
  });
  it('accepts a reviewed current bill for the assigned vehicle', async () => {
    await expect(
      requireEwayForPickup(
        database(
          { applicability: 'REQUIRED', version: 2 },
          { bill_number: '123456789012', vehicle_number: 'GJ-01 AB 1234' },
          { registration_number: 'GJ01AB1234' },
        ),
        'cargo',
        'trip',
      ),
    ).resolves.toBeUndefined();
  });
});
