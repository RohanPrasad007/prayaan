import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entityQueueProgress } from './entity-queue-progress';
test('zero, missing, negative, fractional or overflowing document counts never imply final readiness', () => {
  for (const [required, reviewed] of [
    [0, 0],
    [undefined, undefined],
    [-1, -1],
    [2, 3],
    [2, -1],
    [2, 1.5],
    [Infinity, Infinity],
  ]) {
    assert.equal(
      entityQueueProgress({
        required_documents: required,
        reviewed_documents: reviewed,
      }).ready,
      false,
    );
    assert.equal(
      entityQueueProgress({
        required_documents: required,
        reviewed_documents: reviewed,
      }).known,
      false,
    );
  }
  assert.equal(
    entityQueueProgress({ required_documents: 2, reviewed_documents: 1 }).known,
    true,
  );
  assert.equal(
    entityQueueProgress({ required_documents: 2, reviewed_documents: 2 }).ready,
    true,
  );
});
test('supplied missing/outdated/rejected/upload-incomplete documents cannot confirm complete-count readiness', () => {
  const doc = {
    uploaded: true,
    current: true,
    reviewDecision: 'MANUALLY_REVIEWED',
  };
  assert.equal(
    entityQueueProgress({
      required_documents: 2,
      reviewed_documents: 2,
      documents: [doc, doc],
    }).ready,
    true,
  );
  for (const docs of [
    [],
    [doc],
    [doc, { ...doc, current: false }],
    [doc, { ...doc, uploaded: false }],
    [doc, { ...doc, reviewDecision: 'REJECTED' }],
  ]) {
    const result = entityQueueProgress({
      required_documents: 2,
      reviewed_documents: 2,
      documents: docs,
    });
    assert.equal(result.ready, false);
    assert.equal(result.inconsistent, true);
  }
});
