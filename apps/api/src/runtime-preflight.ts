import type { Pool } from 'pg';

// Probe the executing connection, rather than trusting a URL or SET ROLE fixture.
// Errors deliberately contain neither connection strings nor database error text.
export async function verifyRuntimeDatabase(
  db: Pick<Pool, 'query'>,
): Promise<void> {
  const result = await db.query(`
    select current_user as role, r.rolsuper, r.rolbypassrls,
      r.rolcreaterole, r.rolcreatedb, r.rolreplication,
      has_schema_privilege(current_user,'better_auth','USAGE') as auth_access,
      has_schema_privilege(current_user,'app','USAGE') as app_access,
      coalesce(has_function_privilege(current_user,
        to_regprocedure('app.document_review_state(text,uuid)'), 'EXECUTE'),false) as document_access,
      coalesce(has_function_privilege(current_user,to_regprocedure('app.rfq_bid_pickup_is_current(uuid)'),'EXECUTE'),false) as rfq_gate_access,
      coalesce(has_function_privilege(current_user,to_regprocedure('app.entity_review_feedback(text,uuid)'),'EXECUTE'),false) as entity_feedback_access
    from pg_roles r where r.rolname=current_user
  `);
  const row = result.rows[0];
  if (
    !row ||
    row.role !== 'prayaan_api' ||
    row.rolsuper ||
    row.rolbypassrls ||
    row.rolcreaterole ||
    row.rolcreatedb ||
    row.rolreplication ||
    row.auth_access ||
    !row.app_access ||
    !row.rfq_gate_access ||
    !row.entity_feedback_access ||
    !row.document_access
  ) {
    throw new Error(
      'Runtime database preflight failed: require restricted prayaan_api and current migrations',
    );
  }
}

// Coalesce concurrent cold requests. Failed checks are retried after a short
// backoff, so correcting permissions can recover a warm serverless instance.
export function runtimeReadiness(check: () => Promise<void>, now = Date.now) {
  let pending: Promise<void> | undefined;
  let retryAt = 0;
  return () => {
    if (pending && (retryAt === 0 || now() < retryAt)) return pending;
    retryAt = 0;
    pending = check().catch(() => {
      retryAt = now() + 30_000;
      throw new Error(
        'Runtime database unavailable; check restricted role and migration preflight',
      );
    });
    return pending;
  };
}
