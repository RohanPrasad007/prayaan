import { expect, it } from 'vitest';
import { dispatchTimeIso, localDispatchTime } from './dispatch-schedule';
it('preserves exact saved instants despite display-minute precision and a later clock', () => {
  const saved = '2026-12-12T09:01:12.123Z';
  const value = localDispatchTime(new Date(saved));
  expect(dispatchTimeIso(value, saved)).toBe(saved);
  expect(dispatchTimeIso('')).toBe('');
});
it('serializes an intentional local edit rather than silently restoring it', () => {
  const edited = '2026-12-12T16:35';
  expect(dispatchTimeIso(edited, '2026-12-12T09:01:00Z')).toBe(
    new Date(edited).toISOString(),
  );
});
