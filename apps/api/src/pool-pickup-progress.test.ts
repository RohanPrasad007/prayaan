import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('./stop-cargo-plan.js', () => ({ readStopCargoPlan: vi.fn() }));
import { readStopCargoPlan } from './stop-cargo-plan.js';
import { readPoolExecution } from './pool-stop-execution.js';
const stop = {
  id: 'pickup-b',
  sequence: 1,
  kind: 'PICKUP',
  address: { city: 'Sachin' },
  pickupConsignmentIds: ['b'],
  dropConsignmentIds: [],
};
beforeEach(() => {
  vi.mocked(readStopCargoPlan).mockResolvedValue({
    stops: [stop],
    legs: [],
    executionState: 'PLANNED_ONLY',
  } as any);
});
function query(
  cargo: Record<string, unknown>[],
  loads: Record<string, unknown>[],
  events: unknown[] = [],
) {
  return {
    query: vi
      .fn()
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ trip_version: 8 }] })
      .mockResolvedValueOnce({ rows: events })
      .mockResolvedValueOnce({ rows: cargo })
      .mockResolvedValueOnce({ rows: loads }),
  };
}
it('projects saved verification, reviewed load and evidence for the exact current consignment', async () => {
  const q = query(
    [
      { id: 'a', status: 'IN_TRANSIT', pickupCodeVerified: true },
      {
        id: 'b',
        status: 'ASSIGNED',
        pickupCodeVerified: true,
        is_cargo_ready: true,
      },
    ],
    [
      {
        consignment_id: 'b',
        kind: 'LOAD',
        status: 'REVIEW_REQUIRED',
        evidence_id: 'proof-b',
        item_variance: true,
      },
    ],
  );
  const result = await readPoolExecution(q as any, 'trip', 'driver-b');
  expect(result?.nextStop?.id).toBe('pickup-b');
  expect(result?.consignments.find((c) => c.id === 'b')).toMatchObject({
    pickupCodeVerified: true,
    pickupLoadStatus: 'REVIEW_REQUIRED',
    pickupEvidenceSaved: true,
    pickupItemVariance: true,
  });
  expect(result?.consignments.find((c) => c.id === 'a')).toMatchObject({
    pickupLoadStatus: null,
    pickupEvidenceSaved: false,
    pickupItemVariance: false,
  });
  expect(q.query.mock.calls[2]?.[1]).toEqual(['trip', 'driver-b']);
});
it('does not turn quantities into photo evidence or verification', async () => {
  const q = query(
    [{ id: 'b', status: 'ASSIGNED', pickupCodeVerified: false }],
    [
      {
        consignment_id: 'b',
        kind: 'LOAD',
        status: 'RECORDED',
        evidence_id: null,
      },
    ],
  );
  const result = await readPoolExecution(q as any, 'trip', 'driver');
  expect(result?.consignments[0]).toMatchObject({
    pickupCodeVerified: false,
    pickupLoadStatus: 'RECORDED',
    pickupEvidenceSaved: false,
  });
});
it('leaves another Seller unverified with no saved load even if earlier cargo is complete', async () => {
  const q = query(
    [{ id: 'b', status: 'ASSIGNED', pickupCodeVerified: false }],
    [
      {
        consignment_id: 'a',
        kind: 'LOAD',
        status: 'RECORDED',
        evidence_id: 'proof-a',
      },
    ],
  );
  const result = await readPoolExecution(q as any, 'trip', 'driver');
  expect(result?.consignments[0]).toMatchObject({
    pickupCodeVerified: false,
    pickupLoadStatus: null,
    pickupEvidenceSaved: false,
  });
});
it('reads current submitted pool proof newest first, keeping older proof as history', async () => {
  const q = query(
    [{ id: 'b', status: 'DELIVERY_PENDING_CONFIRMATION' }],
    [],
    [
      {
        kind: 'POOL_STOP_PREPARED',
        details: {
          consignmentId: 'b',
          kind: 'DROP',
          evidenceId: 'corrected-proof',
        },
      },
      {
        kind: 'POOL_STOP_PREPARED',
        details: { consignmentId: 'b', kind: 'DROP', evidenceId: 'old-proof' },
      },
    ],
  );
  const result = await readPoolExecution(q as any, 'trip', 'driver');
  expect(q.query.mock.calls[1]?.[0]).toContain(
    'order by created_at desc,id desc',
  );
  expect(result?.consignments[0].deliveryEvidenceId).toBe('corrected-proof');
});
