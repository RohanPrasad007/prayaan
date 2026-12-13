import { expect, it } from 'vitest';
import { runtimeTargetIssues } from './runtime-target.js';

const ref = 'aqziacloliklfqxvtzjj';
const owner = `postgresql://postgres.${ref}:secret@aws-1-ap-south-1.pooler.supabase.com:5432/postgres`;
const runtime = `postgresql://prayaan_api.${ref}:secret@aws-1-ap-south-1.pooler.supabase.com:6543/postgres`;

it('accepts matching owner, runtime, and API projects', () => {
  expect(
    runtimeTargetIssues({
      DATABASE_URL: owner,
      RUNTIME_DATABASE_URL: runtime,
      SUPABASE_URL: `https://${ref}.supabase.co`,
      VT_SUPABASE_PROJECT_REF: ref,
    }),
  ).toEqual([]);
});

it('requires an explicit project ref for remote databases', () => {
  expect(
    runtimeTargetIssues({ DATABASE_URL: owner }).map((issue) => issue.field),
  ).toEqual(['VT_SUPABASE_PROJECT_REF']);
});

it('rejects any mixed project before the API starts', () => {
  const other = 'bbbbbbbbbbbbbbbbbbbb';
  expect(
    runtimeTargetIssues({
      DATABASE_URL: owner.replace(ref, other),
      RUNTIME_DATABASE_URL: runtime.replace(ref, other),
      SUPABASE_URL: `https://${other}.supabase.co`,
      VT_SUPABASE_PROJECT_REF: ref,
    }).map((issue) => issue.field),
  ).toEqual(['DATABASE_URL', 'RUNTIME_DATABASE_URL', 'SUPABASE_URL']);
});

it('permits an isolated local database without VT credentials', () => {
  expect(
    runtimeTargetIssues({
      DATABASE_URL: 'postgresql://postgres:local@localhost:5432/vt_test',
    }),
  ).toEqual([]);
});
