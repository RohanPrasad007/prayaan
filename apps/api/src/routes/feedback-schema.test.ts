import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import {
  feedbackAction,
  feedbackCreate,
  feedbackList,
} from './feedback-schema.js';
it('validates bounded feedback and strips no forged authority fields', () => {
  const input = {
    clientRequestId: randomUUID(),
    category: 'BUG',
    subject: 'Broken gate selector',
    description: 'Saved gate is missing from the selector.',
  };
  expect(
    feedbackCreate.safeParse({ ...input, contextPath: '/(app)/(tabs)/profile' })
      .success,
  ).toBe(true);
  for (const bad of [
    { subject: ' ' },
    { description: 'x'.repeat(4001) },
    { source: 'admin' },
    { auth_user_id: 'someone' },
    { contextPath: '/checkout?token=secret' },
    { contextPath: 'https://external.test' },
  ])
    expect(feedbackCreate.safeParse({ ...input, ...bad }).success).toBe(false);
  expect(
    feedbackAction.safeParse({
      clientRequestId: randomUUID(),
      expectedVersion: 1,
    }).success,
  ).toBe(false);
  expect(
    feedbackAction.safeParse({
      clientRequestId: randomUUID(),
      expectedVersion: 1,
      status: 'RESOLVED',
    }).success,
  ).toBe(true);
  expect(feedbackList.safeParse({ limit: 500 }).success).toBe(false);
});
