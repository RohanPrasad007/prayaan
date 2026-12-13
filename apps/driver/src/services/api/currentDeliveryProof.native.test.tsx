import { currentDeliveryProof } from './currentDeliveryProof';
const event = (
  id: string,
  evidenceId: string,
  date: string,
  consignmentId?: string,
) => ({
  id,
  kind: consignmentId ? 'POOL_STOP_PREPARED' : 'DELIVERY_SUBMITTED',
  created_at: date,
  details: {
    evidenceId,
    ...(consignmentId ? { kind: 'DROP', consignmentId } : {}),
  },
});
it('chooses latest submitted proof even when history is unsorted', () => {
  const trip = {
    id: 'trip',
    consignments: [{ id: 'b' }],
    events: [
      event('new', 'corrected', '2026-12-13T07:04:09Z'),
      event('old', 'original', '2026-12-13T07:01:54Z'),
    ],
  };
  expect(currentDeliveryProof(trip, 'trip', 'b')).toEqual({
    consignmentId: 'b',
    evidenceId: 'corrected',
  });
  expect(
    currentDeliveryProof(
      { ...trip, events: [...trip.events].reverse() },
      'trip',
      'b',
    ).evidenceId,
  ).toBe('corrected');
});
it('never transfers another pooled Buyer proof or whole-trip proof', () => {
  const trip = {
    id: 'trip',
    consignments: [{ id: 'a' }, { id: 'b' }],
    events: [
      event('a', 'proof-a', '2026-12-13T08:00:00Z', 'a'),
      event('whole', 'wrong', '2026-12-13T09:00:00Z'),
    ],
  };
  expect(() => currentDeliveryProof(trip, 'trip', 'b')).toThrow();
  expect(() => currentDeliveryProof(trip, 'trip')).toThrow();
  expect(() => currentDeliveryProof(trip, 'trip', 'foreign')).toThrow();
  expect(() => currentDeliveryProof(trip, 'other', 'a')).toThrow();
});
it('scopes pooled corrections and resolves equal timestamps by server event ID', () => {
  const trip = {
    id: 'trip',
    consignments: [{ id: 'a' }, { id: 'b' }],
    events: [
      event('001', 'old', '2026-12-13T08:00:00Z', 'b'),
      event('999', 'other-buyer', '2026-12-13T09:00:00Z', 'a'),
      event('002', 'corrected', '2026-12-13T08:00:00Z', 'b'),
    ],
  };
  expect(currentDeliveryProof(trip, 'trip', 'b').evidenceId).toBe('corrected');
});
it('does not revive older proof when the latest submitted event is incomplete', () => {
  const trip = {
    id: 'trip',
    consignments: [{ id: 'b' }],
    events: [
      event('old', 'old', '2026-12-13T08:00:00Z'),
      {
        id: 'new',
        kind: 'DELIVERY_SUBMITTED',
        created_at: '2026-12-13T09:00:00Z',
      },
    ],
  };
  expect(() => currentDeliveryProof(trip, 'trip', 'b')).toThrow();
});
