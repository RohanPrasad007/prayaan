import { localTripDraftPending } from './localTripDraftPending';
it.each([
  'DELIVERY_PENDING_CONFIRMATION',
  'DELIVERED',
  'COMPLETED',
  'CANCELLED',
])(
  'does not call a server-confirmed %s state a local unloading draft',
  (status) => {
    expect(localTripDraftPending(status, 'unloading', 'unloading')).toBe(false);
  },
);
it.each(['at_delivery', 'unloading'])(
  'preserves a genuine %s draft while server is still travelling',
  (stage) => {
    expect(localTripDraftPending('IN_PROGRESS', stage, stage)).toBe(true);
  },
);
it('recognizes server loading confirmation and rejects unrelated cached stages', () => {
  expect(localTripDraftPending('LOADING', 'loading', 'loading')).toBe(false);
  expect(localTripDraftPending('ACKNOWLEDGED', 'loading', 'loading')).toBe(
    true,
  );
  expect(localTripDraftPending('IN_PROGRESS', 'unloading', 'in_transit')).toBe(
    false,
  );
});
