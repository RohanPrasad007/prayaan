import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PoolClient } from 'pg';
import { assertPoolVehicleEligible } from './active-pool-vehicle.js';
import { requireDemoVehicleCompliance } from './vehicle-compliance.js';
import { simulatedVerificationEnabled } from './verification-mode.js';
vi.mock('./vehicle-compliance.js', () => ({
  requireDemoVehicleCompliance: vi.fn(),
}));
vi.mock('./verification-mode.js', () => ({
  simulatedVerificationEnabled: vi.fn(),
}));
const client = { query: vi.fn() } as unknown as Pick<PoolClient, 'query'>;
const truck = {
  id: 'truck',
  owner_business_id: 'fleet',
  accepting_pool_loads: true,
  status: 'AVAILABLE',
  archived_at: null,
  manual_ready: false,
  verification_status: 'DEMO',
};
beforeEach(() => {
  vi.resetAllMocks();
});
describe('pooled truck verification parity with dispatch', () => {
  it.each([true, false])(
    'rejects legacy DEMO regardless of the old simulation flag: %s',
    async (enabled) => {
      vi.mocked(simulatedVerificationEnabled).mockReturnValue(enabled);
      await expect(
        assertPoolVehicleEligible(client, truck, 'fleet'),
      ).rejects.toMatchObject({ code: 'VEHICLE_DOCUMENTS_REQUIRED' });
      expect(requireDemoVehicleCompliance).not.toHaveBeenCalled();
    },
  );
  it('requires both explicit entity approval and current document readiness', async () => {
    await expect(
      assertPoolVehicleEligible(
        client,
        { ...truck, verification_status: 'VERIFIED', manual_ready: true },
        'fleet',
      ),
    ).resolves.toBeUndefined();
    for (const change of [
      { verification_status: 'VERIFIED', manual_ready: false },
      { verification_status: 'DEMO', manual_ready: true },
    ])
      await expect(
        assertPoolVehicleEligible(client, { ...truck, ...change }, 'fleet'),
      ).rejects.toMatchObject({ code: 'VEHICLE_DOCUMENTS_REQUIRED' });
  });
  it('reports owner opt-out distinctly', async () => {
    await expect(
      assertPoolVehicleEligible(
        client,
        { ...truck, accepting_pool_loads: false },
        'fleet',
      ),
    ).rejects.toMatchObject({ code: 'TRUCK_NOT_ACCEPTING' });
  });
  it.each([
    { status: 'MAINTENANCE' },
    { archived_at: new Date() },
    { owner_business_id: 'another-fleet' },
  ])('retains truck availability and ownership guards: %j', async (change) => {
    await expect(
      assertPoolVehicleEligible(client, { ...truck, ...change }, 'fleet'),
    ).rejects.toMatchObject({ code: 'VEHICLE_INELIGIBLE' });
  });
});
