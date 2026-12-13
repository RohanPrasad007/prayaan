import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDatabaseTarget } from './check-db-target.mjs';

const ref = 'aqziacloliklfqxvtzjj';
const other = 'bbbbbbbbbbbbbbbbbbbb';
const owner = `postgresql://postgres.${ref}:secret@aws-0-ap-south-1.pooler.supabase.com:5432/postgres`;
const runtime = `postgresql://vt_api.${ref}:secret@aws-0-ap-south-1.pooler.supabase.com:6543/postgres`;

test('accepts the one VT project across owner, runtime, and API URLs', () => {
  assert.match(
    checkDatabaseTarget({
      DATABASE_URL: owner,
      RUNTIME_DATABASE_URL: runtime,
      SUPABASE_URL: `https://${ref}.supabase.co`,
      VT_SUPABASE_PROJECT_REF: ref,
    }),
    /verified/,
  );
});

test('fails closed when the remote project ref is absent or any URL differs', () => {
  assert.throws(
    () => checkDatabaseTarget({ DATABASE_URL: owner }),
    /Set VT_SUPABASE_PROJECT_REF/,
  );
  assert.throws(
    () =>
      checkDatabaseTarget({
        DATABASE_URL: owner,
        VT_SUPABASE_PROJECT_REF: other,
      }),
    /DATABASE_URL/,
  );
  assert.throws(
    () =>
      checkDatabaseTarget({
        DATABASE_URL: owner,
        RUNTIME_DATABASE_URL: runtime.replace(ref, other),
        VT_SUPABASE_PROJECT_REF: ref,
      }),
    /RUNTIME_DATABASE_URL/,
  );
  assert.throws(
    () =>
      checkDatabaseTarget({
        DATABASE_URL: owner,
        SUPABASE_URL: `https://${other}.supabase.co`,
        VT_SUPABASE_PROJECT_REF: ref,
      }),
    /SUPABASE_URL/,
  );
});

test('allows CI disposable Postgres without VT credentials', () => {
  assert.match(
    checkDatabaseTarget({
      DATABASE_URL: 'postgresql://postgres:local@localhost:5432/vt_test',
    }),
    /Local/,
  );
});

test('checks direct Supabase hosts as strictly as pooler hosts', () => {
  assert.match(
    checkDatabaseTarget({
      DATABASE_URL: `postgresql://postgres:secret@db.${ref}.supabase.co/postgres`,
      VT_SUPABASE_PROJECT_REF: ref,
    }),
    /verified/,
  );
  assert.throws(
    () =>
      checkDatabaseTarget({
        DATABASE_URL: `postgresql://postgres:secret@db.${ref}.supabase.co/postgres`,
      }),
    /Set VT_SUPABASE_PROJECT_REF/,
  );
});
