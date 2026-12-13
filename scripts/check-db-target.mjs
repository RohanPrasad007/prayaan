import { fileURLToPath } from 'node:url';
import path from 'node:path';
import dotenv from 'dotenv';

const root = fileURLToPath(new URL('../', import.meta.url));

export function projectRefFromUrl(value, kind) {
  if (!value) return null;
  const url = new URL(value);
  const host = url.hostname.toLowerCase();
  if (kind === 'api') {
    return /^([a-z0-9]+)\.supabase\.co$/.exec(host)?.[1] ?? null;
  }
  if (host.endsWith('.pooler.supabase.com')) {
    const ref = url.username.split('.').at(-1);
    return /^[a-z0-9]{20}$/.test(ref) ? ref : null;
  }
  return /^db\.([a-z0-9]+)\.supabase\.co$/.exec(host)?.[1] ?? null;
}

export function checkDatabaseTarget(env) {
  const owner = projectRefFromUrl(env.DATABASE_URL, 'database');
  const runtime = projectRefFromUrl(env.RUNTIME_DATABASE_URL, 'database');
  const api = projectRefFromUrl(env.SUPABASE_URL, 'api');
  const remote = [env.DATABASE_URL, env.RUNTIME_DATABASE_URL].some((value) => {
    if (!value) return false;
    const host = new URL(value).hostname.toLowerCase();
    return (
      host.endsWith('.pooler.supabase.com') ||
      /^db\.[a-z0-9]+\.supabase\.co$/.test(host)
    );
  });
  if (!remote) return 'Local or non-Supabase database target';
  const expected = env.VT_SUPABASE_PROJECT_REF;
  if (!expected || !/^[a-z0-9]{20}$/.test(expected)) {
    throw new Error(
      'Set VT_SUPABASE_PROJECT_REF before using a remote Supabase database',
    );
  }
  if (!owner || owner !== expected)
    throw new Error(
      'DATABASE_URL does not target the expected Supabase project',
    );
  if (env.RUNTIME_DATABASE_URL && runtime !== expected) {
    throw new Error(
      'RUNTIME_DATABASE_URL does not target the expected Supabase project',
    );
  }
  if (env.SUPABASE_URL && api !== expected) {
    throw new Error(
      'SUPABASE_URL does not target the expected Supabase project',
    );
  }
  return `Supabase project ${expected} verified`;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  dotenv.config({ path: path.join(root, 'apps/api/.env'), quiet: true });
  try {
    console.log(checkDatabaseTarget(process.env));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
