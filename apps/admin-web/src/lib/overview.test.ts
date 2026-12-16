import { test } from 'node:test';
import assert from 'node:assert/strict';
import { overviewSnapshot, overviewHealth, caseTotal } from './overview';
const now = Date.parse('2026-12-14T16:00:00Z');
const fixture = () => ({
  checkedAt: new Date(now).toISOString(),
  worker: { lastCompletedAt: new Date(now).toISOString(), stale: false },
  jobs: { pending: 2, failed: 1 },
  outbox: { pending: 3, dead_lettered: 0 },
  cases: { support_open: 1, dispute_open: 2, incident_open: 0 },
});
test('snapshot age and heartbeat age are independent and never turn malformed/future timestamps healthy', () => {
  const value = fixture();
  assert.equal(overviewHealth(overviewSnapshot(value), now), 'HEALTHY');
  assert.equal(overviewHealth(overviewSnapshot(value), now + 121000), 'OLD');
  assert.equal(overviewHealth(overviewSnapshot(value), now + 901000), 'STALE');
  for (const time of ['invalid', '2027-01-01T00:00:00Z']) {
    assert.equal(
      overviewHealth(overviewSnapshot({ ...value, checkedAt: time }), now),
      'UNKNOWN',
    );
    assert.equal(
      overviewHealth(
        overviewSnapshot({
          ...value,
          worker: { ...value.worker, lastCompletedAt: time },
        }),
        now,
      ),
      'UNKNOWN',
    );
  }
  assert.equal(
    overviewHealth(
      overviewSnapshot({ ...value, worker: { ...value.worker, stale: true } }),
      now,
    ),
    'STALE',
  );
});
test('partial and corrupt counts stay unknown while genuine zero/high counts remain exact', () => {
  assert.equal(caseTotal(overviewSnapshot(fixture())), 3);
  for (const invalid of [null, undefined, '3', -1, 1.5, NaN, Infinity]) {
    const result = overviewSnapshot({
      ...fixture(),
      cases: { support_open: invalid, dispute_open: 2, incident_open: 0 },
    });
    assert.equal(result.cases.support_open, null);
    assert.equal(caseTotal(result), null);
    assert.equal(result.cases.incident_open, 0);
  }
  assert.equal(
    overviewSnapshot({ jobs: { pending: 1234567 } }).jobs.pending,
    1234567,
  );
  assert.equal(caseTotal(overviewSnapshot({})), null);
  assert.equal(overviewHealth(overviewSnapshot(null), now), 'UNKNOWN');
});
