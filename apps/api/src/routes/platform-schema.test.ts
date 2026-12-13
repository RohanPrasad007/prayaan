import { expect, it } from 'vitest';
import { platformTriageInputSchema } from './platform-schema.js';
it.each(['OPEN', 'ACKNOWLEDGED', 'ESCALATED', 'CLOSED_INTERNAL'])(
  'permits bounded internal state %s without a customer outcome mutation',
  (state) => {
    expect(
      platformTriageInputSchema.parse({
        action: 'STATE',
        state,
        reason: 'Recorded internal work decision',
      }),
    ).toEqual({
      action: 'STATE',
      state,
      reason: 'Recorded internal work decision',
    });
  },
);
it.each(['RESOLVED', 'PAYEE_CONFIRMED', 'EMERGENCY_DISPATCHED'])(
  'rejects domain outcome %s as an internal triage state',
  (state) => {
    expect(
      platformTriageInputSchema.safeParse({
        action: 'STATE',
        state,
        reason: 'Cannot resolve a customer outcome here',
      }).success,
    ).toBe(false);
  },
);
it('rejects missing/empty reasons and preserves exact note body limits', () => {
  expect(
    platformTriageInputSchema.safeParse({
      action: 'STATE',
      state: 'CLOSED_INTERNAL',
      reason: '',
    }).success,
  ).toBe(false);
  expect(
    platformTriageInputSchema.safeParse({
      action: 'NOTE',
      body: 'x'.repeat(2001),
      reason: 'Valid reason',
    }).success,
  ).toBe(false);
});
