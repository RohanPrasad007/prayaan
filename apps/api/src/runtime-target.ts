type TargetEnvironment = {
  DATABASE_URL: string;
  RUNTIME_DATABASE_URL?: string;
  SUPABASE_URL?: string;
  VT_SUPABASE_PROJECT_REF?: string;
};

type TargetIssue = {
  field: keyof TargetEnvironment;
  message: string;
};

function databaseProjectRef(value: string): string | null {
  const url = new URL(value);
  const host = url.hostname.toLowerCase();
  if (host.endsWith('.pooler.supabase.com')) {
    const ref = decodeURIComponent(url.username).split('.').at(-1);
    return ref && /^[a-z0-9]{20}$/.test(ref) ? ref : null;
  }
  return /^db\.([a-z0-9]{20})\.supabase\.co$/.exec(host)?.[1] ?? null;
}

function isSupabaseDatabase(value: string): boolean {
  const host = new URL(value).hostname.toLowerCase();
  return (
    host.endsWith('.pooler.supabase.com') ||
    /^db\.[a-z0-9]+\.supabase\.co$/.test(host)
  );
}

/** Keep deployed API, auth, worker, and Storage traffic on one Supabase project. */
export function runtimeTargetIssues(env: TargetEnvironment): TargetIssue[] {
  const remote = [env.DATABASE_URL, env.RUNTIME_DATABASE_URL].some(
    (value) => value && isSupabaseDatabase(value),
  );
  if (!remote) return [];

  const expected = env.VT_SUPABASE_PROJECT_REF;
  if (!expected) {
    return [
      {
        field: 'VT_SUPABASE_PROJECT_REF',
        message: 'Required for a remote Supabase database',
      },
    ];
  }

  const issues: TargetIssue[] = [];
  if (databaseProjectRef(env.DATABASE_URL) !== expected) {
    issues.push({
      field: 'DATABASE_URL',
      message: 'Owner database targets another Supabase project',
    });
  }
  if (
    env.RUNTIME_DATABASE_URL &&
    databaseProjectRef(env.RUNTIME_DATABASE_URL) !== expected
  ) {
    issues.push({
      field: 'RUNTIME_DATABASE_URL',
      message: 'Runtime database targets another Supabase project',
    });
  }
  if (env.SUPABASE_URL) {
    const apiRef = /^([a-z0-9]{20})\.supabase\.co$/.exec(
      new URL(env.SUPABASE_URL).hostname.toLowerCase(),
    )?.[1];
    if (apiRef !== expected) {
      issues.push({
        field: 'SUPABASE_URL',
        message: 'Supabase API targets another project',
      });
    }
  }
  return issues;
}
