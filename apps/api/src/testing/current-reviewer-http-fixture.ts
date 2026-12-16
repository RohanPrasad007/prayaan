import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import * as db from '../db.js';
import { assertIsolatedHttpFixture } from './isolated-http-fixture.js';

export type CurrentReviewer = {
  id: string;
  call: (
    path: string,
    body?: object,
    key?: string,
  ) => Promise<{ status: number; body: any }>;
};
/** Closed-roster identity is created only in this owned loopback database.
 * SMTP delivery is captured by the caller. Existing identities are never borrowed. */
export async function withCurrentReviewerFixture(
  options: {
    base: string;
    codeForEmail: (email: string) => string | undefined;
  },
  run: (reviewer: CurrentReviewer) => Promise<void>,
) {
  await assertIsolatedHttpFixture(options.base);
  const email = '007rohanprasad@gmail.com';
  const before = await db.adminPool.query(
    'select id from better_auth."user" where lower(email)=$1',
    [email],
  );
  expect(before.rows, 'Never reuse a pre-existing staff identity').toEqual([]);
  const roster = await db.adminPool.query(
    'select role,active from app.platform_admin_roster where email=$1',
    [email],
  );
  expect(roster.rows).toEqual([{ role: 'ADMIN', active: true }]);
  let id: string | undefined, primaryError: unknown;
  try {
    const auth = async (path: string, body: object) =>
      fetch(`${options.base}/api/auth/${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:43219',
        },
        body: JSON.stringify(body),
      });
    expect(
      (
        await auth('email-otp/send-verification-otp', {
          email,
          type: 'sign-in',
        })
      ).status,
    ).toBe(200);
    const otp = options.codeForEmail(email);
    expect(otp).toMatch(/^\d{6}$/);
    const response = await auth('sign-in/email-otp', { email, otp });
    const signed = await response.json();
    expect(response.status, JSON.stringify(signed)).toBe(200);
    id = signed.user.id as string;
    const cookie = response.headers
      .getSetCookie()
      .map((line) => line.split(';')[0])
      .join('; ');
    expect(cookie).toContain('better-auth.session_token=');
    const call = async (
      path: string,
      body?: object,
      key: string = randomUUID(),
    ) => {
      const response = await fetch(`${options.base}/api/v1${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          Cookie: cookie,
          'Content-Type': 'application/json',
          Origin: 'http://localhost:43219',
          ...(body ? { 'Idempotency-Key': key } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: response.status, body: await response.json() };
    };
    const me = await call('/platform/me');
    expect(me.status, JSON.stringify(me.body)).toBe(200);
    expect(me.body.data).toMatchObject({ userId: id, role: 'ADMIN' });
    await run({ id: id!, call });
  } catch (error) {
    primaryError = error;
    throw error;
  } finally {
    try {
      // The preflight above proved this canonical email had no existing account.
      const owned = id
        ? [id]
        : (
            await db.adminPool.query(
              'select id from better_auth."user" where lower(email)=$1',
              [email],
            )
          ).rows.map((r) => r.id as string);
      await db.adminTransaction(async (q) => {
        await q.query(
          'delete from app.platform_audit where actor_user_id=any($1::text[])',
          [owned],
        );
        await q.query(
          'delete from app.idempotency_records where actor_user_id=any($1::text[])',
          [owned],
        );
        await q.query(
          'delete from app.profiles where auth_user_id=any($1::text[])',
          [owned],
        );
        await q.query(
          'delete from better_auth."user" where id=any($1::text[])',
          [owned],
        );
      });
    } catch (error) {
      if (primaryError !== undefined)
        throw new AggregateError(
          [primaryError, error],
          'Reviewer fixture and owned cleanup failed',
        );
      throw error;
    }
  }
}
