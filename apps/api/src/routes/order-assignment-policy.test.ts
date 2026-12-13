import { expect, it, vi } from 'vitest';
import { resolveTripAssignment } from '@vt/api-contract/consignment-trip';
import { readOrderJourney } from '../order-journey.js';
const id = (n: number) =>
  `550e8400-e29b-41d4-a716-${String(n).padStart(12, '0')}`;
const trip = id(1),
  cargo = id(2);
const row = (n = 3, status = 'ACKNOWLEDGED') => ({
  id: id(n),
  consignment_id: cargo,
  trip_id: trip,
  driver_id: id(4),
  vehicle_id: id(5),
  status,
  driver_name: null,
  vehicle_registration: null,
});
it.each(['CANCELLED', 'REPLACED', 'REJECTED'])(
  'ignores latest %s history while retaining a live assignment',
  (status) => {
    for (const rows of [
      [row(8, status), row()],
      [row(), row(8, status)],
    ]) {
      expect(resolveTripAssignment(trip, 'ACKNOWLEDGED', rows)).toEqual({
        state: 'ACKNOWLEDGED',
        assignment: row(),
      });
    }
  },
);
it('keeps pending, no assignment, retired, completed and ambiguous states distinct', () => {
  expect(
    resolveTripAssignment(trip, 'AWAITING_ACK', [row(3, 'PENDING_ACK')]).state,
  ).toBe('PENDING_ACK');
  expect(resolveTripAssignment(trip, 'PLANNED', []).state).toBe('UNASSIGNED');
  expect(
    resolveTripAssignment(trip, 'PLANNED', [row(3, 'CANCELLED')]).state,
  ).toBe('CANCELLED');
  expect(
    resolveTripAssignment(trip, 'COMPLETED', [row(3, 'COMPLETED')]).state,
  ).toBe('COMPLETED');
  expect(resolveTripAssignment(trip, 'COMPLETED', []).state).toBe(
    'UNAVAILABLE',
  );
  expect(
    resolveTripAssignment(trip, 'IN_PROGRESS', [row(), row(6)]).state,
  ).toBe('AMBIGUOUS');
});
it.each([
  { ...row(), trip_id: id(90) },
  { ...row(), driver_id: null },
  { ...row(), vehicle_id: 'missing' },
  { ...row(), id: undefined },
  { ...row(), status: 'UNKNOWN' },
])('rejects invalid or foreign assignment identity %#', (bad) => {
  expect(resolveTripAssignment(trip, 'IN_PROGRESS', [bad]).state).toBe(
    'UNAVAILABLE',
  );
});
it('does not reuse completed or cancelled assignment state on a live trip', () => {
  expect(
    resolveTripAssignment(trip, 'IN_PROGRESS', [row(3, 'COMPLETED')])
      .assignment,
  ).toBeNull();
  expect(
    resolveTripAssignment(trip, 'CANCELLED', [row()]).assignment,
  ).toBeNull();
  expect(resolveTripAssignment(trip, 'UNKNOWN', [row()]).state).toBe(
    'UNAVAILABLE',
  );
});
it('rejects inconsistent duplicate IDs and deduplicates identical joined rows', () => {
  expect(resolveTripAssignment(trip, 'IN_PROGRESS', [row(), row()]).state).toBe(
    'ACKNOWLEDGED',
  );
  expect(
    resolveTripAssignment(trip, 'IN_PROGRESS', [
      row(),
      { ...row(), vehicle_id: id(7) },
    ]).state,
  ).toBe('UNAVAILABLE');
});
it('projects assignment by exact cargo and trip with separate retirement history and no roster fetch', async () => {
  const query = vi
    .fn()
    .mockResolvedValueOnce({
      rows: [
        {
          consignment_id: cargo,
          order_id: id(10),
          consignment_status: 'READY',
          trip_id: trip,
          trip_status: 'ACKNOWLEDGED',
        },
        {
          consignment_id: id(20),
          order_id: id(10),
          consignment_status: 'READY',
          trip_id: id(21),
          trip_status: 'ACKNOWLEDGED',
        },
      ],
    })
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({
      rows: [
        row(9, 'CANCELLED'),
        row(),
        {
          ...row(22),
          consignment_id: id(20),
          trip_id: id(21),
          driver_name: 'Other cargo Driver',
        },
      ],
    });
  const result = await readOrderJourney({ query } as any, [cargo, id(20)]);
  expect(result[0]?.trip?.assignment?.id).toBe(id(3));
  expect(result[0]?.trip?.assignmentResolution).toBe('ACKNOWLEDGED');
  expect(result[0]?.trip?.assignmentHistory).toHaveLength(2);
  expect(result[1]?.trip?.assignment?.driver_name).toBe('Other cargo Driver');
  expect(query.mock.calls[3]).toEqual([
    expect.stringContaining('app.order_assignment_display'),
    [[cargo, id(20)]],
  ]);
});
