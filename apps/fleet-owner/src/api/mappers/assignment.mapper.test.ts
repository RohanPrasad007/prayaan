import { describe, expect, it } from 'vitest';
import { mapAssignmentFromDb, mapLoadEventFromDb } from './assignment.mapper';

describe('connected assignment timing', () => {
  it('does not fabricate an acknowledgement deadline or update time', () => {
    const mapped = mapAssignmentFromDb({
      id: '550e8400-e29b-41d4-a716-446655440000',
      status: 'AWAITING_ACK',
    });

    expect(mapped.acknowledgementDueAt).toBe('');
    expect(mapped.lastUpdateDisplay).toBe('');
    expect(mapped.assignedAt).toBe('');
  });

  it('preserves the deadline supplied by the API', () => {
    const dueAt = '2026-12-04T12:30:00.000Z';
    const mapped = mapAssignmentFromDb({
      id: '550e8400-e29b-41d4-a716-446655440000',
      status: 'AWAITING_ACK',
      acknowledgement_due_at: dueAt,
      last_update_display: '18:00',
    });

    expect(mapped.acknowledgementDueAt).toBe(dueAt);
    expect(mapped.lastUpdateDisplay).toBe('18:00');
  });

  it('maps real backend trip events into milestones without inventing missing dates', () => {
    const mapped = mapAssignmentFromDb({
      id: '550e8400-e29b-41d4-a716-446655440000',
      status: 'IN_PROGRESS',
      events: [
        {
          id: 'evt-1',
          trip_id: '550e8400-e29b-41d4-a716-446655440010',
          kind: 'TRIP_STARTED',
          created_at: '2026-12-06T04:15:00.000Z',
        },
        {
          id: 'evt-2',
          trip_id: '550e8400-e29b-41d4-a716-446655440010',
          kind: 'DELIVERY_SUBMITTED',
        },
      ],
    });

    expect(mapped.createdAt).toBe('');
    expect(mapped.milestones).toHaveLength(2);
    expect(mapped.milestones?.[0]).toMatchObject({
      id: 'evt-1',
      kind: 'TRIP_STARTED',
      title: 'Trip started',
      actualAt: '2026-12-06T04:15:00.000Z',
      createdAt: '2026-12-06T04:15:00.000Z',
      status: 'COMPLETED',
    });
    expect(mapped.milestones?.[1]).toMatchObject({
      id: 'evt-2',
      kind: 'DELIVERY_SUBMITTED',
      title: 'Delivery proof submitted',
      actualAt: null,
      createdAt: '',
    });
  });
});

it('groups terminal, waiting and exception assignments from real status when category is absent', () => {
  expect(mapAssignmentFromDb({ status: 'COMPLETED' }).category).toBe(
    'COMPLETED',
  );
  expect(
    mapAssignmentFromDb({ status: 'COMPLETED', category: 'ACTIVE' }).category,
  ).toBe('COMPLETED');
  expect(mapAssignmentFromDb({ status: 'PENDING_ACK' }).category).toBe(
    'AWAITING ACK',
  );
  expect(mapAssignmentFromDb({ status: 'ACK_OVERDUE' }).category).toBe(
    'EXCEPTIONS',
  );
  expect(mapAssignmentFromDb({ status: 'DISCREPANCY' }).category).toBe(
    'EXCEPTIONS',
  );
  expect(mapAssignmentFromDb({ status: 'CANCELLED' }).category).toBe('ALL');
  expect(mapAssignmentFromDb({ status: 'REASSIGNED' }).category).toBe('ALL');
  expect(
    mapAssignmentFromDb({ status: 'COMPLETED' }).milestoneDescription,
  ).toBe('Completed');
});
it('preserves optional booked route endpoint cities and trip state without inferring missing stops or resource release', () => {
  const mapped = mapAssignmentFromDb({
    status: 'ACKNOWLEDGED',
    trip_status: 'COMPLETED',
    route_origin_city: 'Sachin',
    route_destination_city: 'Vadodara',
  });
  expect(mapped).toMatchObject({
    status: 'ACKNOWLEDGED',
    category: 'ACTIVE',
    tripStatus: 'COMPLETED',
    routeOriginCity: 'Sachin',
    routeDestinationCity: 'Vadodara',
  });
  expect(
    mapAssignmentFromDb({ status: 'ACKNOWLEDGED' }).routeOriginCity,
  ).toBeUndefined();
});

describe('recorded load measurements', () => {
  it('preserves explicit zero and decimal strings without inventing missing quantities', () => {
    const mapped = mapLoadEventFromDb({
      actual_weight_kg: '0',
      actual_package_count: '0',
    });
    expect(mapped.actualWeightKg).toBe(0);
    expect(mapped.actualPackageCount).toBe(0);
    expect(mapped.plannedWeightKg).toBeUndefined();
    expect(mapped.plannedPackageCount).toBeUndefined();
    expect(
      mapLoadEventFromDb({ actual_weight_kg: '1020.5' }).actualWeightKg,
    ).toBe(1020.5);
  });
  it.each([null, '', '  ', 'bad', Infinity, false])(
    'keeps invalid measurement %s unknown',
    (value) => {
      expect(
        mapLoadEventFromDb({ actual_weight_kg: value }).actualWeightKg,
      ).toBeUndefined();
    },
  );
});
