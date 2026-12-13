import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateConditionalGate } from './check-conditional-ci-gate.mjs';

test('affected work passes only when every verification succeeds', () => {
  assert.equal(
    evaluateConditionalGate({
      affected: 'true',
      changes: 'success',
      verify: 'success',
    }),
    null,
  );
  assert.equal(
    evaluateConditionalGate({
      affected: 'true',
      changes: 'success',
      verify: 'success',
      database: 'success',
    }),
    null,
  );
  for (const result of ['failure', 'cancelled', 'skipped', '']) {
    assert.ok(
      evaluateConditionalGate({
        affected: 'true',
        changes: 'success',
        verify: result,
      }),
    );
    assert.ok(
      evaluateConditionalGate({
        affected: 'true',
        changes: 'success',
        verify: 'success',
        database: result,
      }),
    );
  }
});

test('unaffected work passes only when dependent jobs are skipped', () => {
  assert.equal(
    evaluateConditionalGate({
      affected: 'false',
      changes: 'success',
      verify: 'skipped',
    }),
    null,
  );
  assert.equal(
    evaluateConditionalGate({
      affected: 'false',
      changes: 'success',
      verify: 'skipped',
      database: 'skipped',
    }),
    null,
  );
  assert.ok(
    evaluateConditionalGate({
      affected: 'false',
      changes: 'success',
      verify: 'success',
    }),
  );
  assert.ok(
    evaluateConditionalGate({
      affected: 'false',
      changes: 'success',
      verify: 'skipped',
      database: 'failure',
    }),
  );
});

test('failed or ambiguous path detection always blocks', () => {
  for (const affected of ['', 'unknown', 'TRUE', undefined]) {
    assert.ok(
      evaluateConditionalGate({
        affected,
        changes: 'success',
        verify: 'skipped',
      }),
    );
  }
  for (const changes of ['failure', 'cancelled', 'skipped', '']) {
    assert.ok(
      evaluateConditionalGate({
        affected: 'false',
        changes,
        verify: 'skipped',
      }),
    );
  }
});
