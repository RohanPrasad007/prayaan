import { test } from 'node:test';
import assert from 'node:assert/strict';
import { workspaceReviewReturn } from './review-navigation';
test('review return preserves only same-kind supported status and bounded page', () => {
  assert.equal(
    workspaceReviewReturn(
      'eway',
      '/review-desk/eway?status=REJECTED&offset=25&q=private&limit=500',
    ),
    '/review-desk/eway?status=REJECTED&offset=25',
  );
  assert.equal(
    workspaceReviewReturn(
      'ratings',
      '/review-desk/ratings?status=HIDDEN&offset=50',
    ),
    '/review-desk/ratings?status=HIDDEN&offset=50',
  );
  for (const invalid of [
    null,
    'https://evil.test',
    '//evil.test',
    '/review-desk/ratings?status=HIDDEN',
    '/review-desk/eway/other',
    '/review-desk/eway#foreign',
    '/review-desk/eway?' + 'x'.repeat(1500),
  ])
    assert.equal(workspaceReviewReturn('eway', invalid), '/review-desk/eway');
  assert.equal(
    workspaceReviewReturn('eway', '/review-desk/eway?status=HIDDEN&offset=-2'),
    '/review-desk/eway',
  );
  assert.equal(
    workspaceReviewReturn(
      'ratings',
      '/review-desk/ratings?status=REJECTED&offset=10001',
    ),
    '/review-desk/ratings',
  );
});
