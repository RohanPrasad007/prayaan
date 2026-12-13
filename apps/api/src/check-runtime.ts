import { pool, adminPool, authPool } from './db.js';
import { verifyRuntimeDatabase } from './runtime-preflight.js';

try {
  await verifyRuntimeDatabase(pool);
  console.log(
    'Runtime preflight passed: restricted prayaan_api with document-review access',
  );
} catch {
  console.error(
    'Runtime preflight failed; verify RUNTIME_DATABASE_URL and installed migrations. No credentials logged.',
  );
  process.exitCode = 1;
} finally {
  await Promise.all([pool.end(), adminPool.end(), authPool.end()]);
}
