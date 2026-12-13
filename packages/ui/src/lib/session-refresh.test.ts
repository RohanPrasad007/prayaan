import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  createSessionRefreshGate,
  sessionRetrySeconds,
  SessionThrottleError,
} from './session-refresh.ts';
test('coalesces completed focus bursts, allows explicit checks and respects cooldown expiry', () => {
  let now = 1000;
  const gate = createSessionRefreshGate(() => now);
  assert.equal(gate.begin(true), true);
  assert.equal(gate.begin(true), false);
  assert.equal(gate.begin(false), true);
  now += 5000;
  assert.equal(gate.begin(true), true);
  gate.throttle(new SessionThrottleError(20));
  assert.equal(gate.begin(false), false);
  now += 19999;
  assert.equal(gate.begin(true), false);
  now++;
  assert.equal(gate.begin(true), true);
  gate.reset();
  assert.equal(gate.begin(true), true);
});
test('handles standard, Better Auth, date, malformed and excessive retry headers with bounded fallback', () => {
  assert.equal(sessionRetrySeconds(new Headers({ 'Retry-After': '12' })), 12);
  assert.equal(sessionRetrySeconds(new Headers({ 'X-Retry-After': '9' })), 9);
  assert.equal(
    sessionRetrySeconds(
      new Headers({ 'Retry-After': 'Thu, 01 Jan 1970 00:00:10 GMT' }),
      1000,
    ),
    9,
  );
  for (const value of ['bad', '-2', '0', 'Infinity'])
    assert.equal(
      sessionRetrySeconds(new Headers({ 'Retry-After': value })),
      30,
    );
  assert.equal(
    sessionRetrySeconds(new Headers({ 'Retry-After': '999999' })),
    300,
  );
});
