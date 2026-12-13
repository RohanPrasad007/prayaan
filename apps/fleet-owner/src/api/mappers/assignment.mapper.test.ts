import { describe, expect, it } from 'vitest';
import { mapAssignmentFromDb } from './assignment.mapper';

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
