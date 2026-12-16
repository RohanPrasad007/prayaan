import { expect, it } from 'vitest';
import {
  assertJudgeTarget,
  judgeId,
  judgeSeedOptions,
} from './judge-demo-seed.js';
const installation = '11a899a0-7671-4f21-8b24-fddfa291ac51';
it('accepts only explicitly isolated local database names', () => {
  expect(() =>
    assertJudgeTarget(
      'postgresql://owner:test@127.0.0.1/prayaan_judge_test',
      installation,
    ),
  ).not.toThrow();
  for (const name of ['postgres', 'prayaan', 'vt-staging'])
    expect(() =>
      assertJudgeTarget(
        `postgresql://owner:test@localhost/${name}`,
        installation,
      ),
    ).toThrow();
});
it('accepts the existing VT staging project only in explicit shared mode', () => {
  const options = judgeSeedOptions({
    JUDGE_DEMO_DATABASE_MODE: 'SHARED_STAGING',
    JUDGE_DEMO_ALLOW_STAGING_ADMIN: 'true',
  });
  expect(() =>
    assertJudgeTarget(
      'postgresql://postgres:test@db.aqziacloliklfqxvtzjj.supabase.co/postgres',
      installation,
      'aqziacloliklfqxvtzjj',
      options,
    ),
  ).not.toThrow();
  expect(() =>
    judgeSeedOptions({ JUDGE_DEMO_DATABASE_MODE: 'SHARED_STAGING' }),
  ).toThrow('explicit');
  expect(() =>
    assertJudgeTarget(
      'postgresql://postgres:test@db.vswyapjmlyjdcjceyugv.supabase.co/postgres',
      installation,
      'vswyapjmlyjdcjceyugv',
      options,
    ),
  ).toThrow();
});
it('refuses known shared projects, mismatches, unknown hosts and transaction pooling', () => {
  for (const ref of ['aqziacloliklfqxvtzjj', 'vswyapjmlyjdcjceyugv'])
    expect(() =>
      assertJudgeTarget(
        `postgresql://postgres:test@db.${ref}.supabase.co/postgres`,
        installation,
        ref,
      ),
    ).toThrow();
  expect(() =>
    assertJudgeTarget(
      'postgresql://postgres:test@db.abcdefghijklmnopqrst.supabase.co/postgres',
      installation,
      'abcdefghijklmnopqrst',
    ),
  ).not.toThrow();
  expect(() =>
    assertJudgeTarget(
      'postgresql://postgres.abcdefghijklmnopqrst:test@aws-1-ap-south-1.pooler.supabase.com:6543/postgres',
      installation,
      'abcdefghijklmnopqrst',
    ),
  ).toThrow();
  expect(() =>
    assertJudgeTarget(
      'postgresql://postgres:test@other.example/postgres',
      installation,
      'abcdefghijklmnopqrst',
    ),
  ).toThrow();
});
it('uses stable IDs per installation without sharing IDs between datasets', () => {
  expect(judgeId(installation, 'buyer-a')).toMatch(/^[a-f0-9-]{36}$/);
  expect(judgeId(installation, 'buyer-a')).toBe(
    judgeId(installation, 'buyer-a'),
  );
  expect(judgeId(installation, 'buyer-a')).not.toBe(
    judgeId(installation, 'buyer-b'),
  );
});
