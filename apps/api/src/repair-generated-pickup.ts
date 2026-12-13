import pg from 'pg';
import { config } from './config.js';
import { repairGeneratedPickup } from './repair-pickup-timing.js';
// Run from repository root after scripts/check-db-target.mjs. Owner connection only;
// dry run by default. Apply requires the exact inspected old target and a reason.
const [consignmentId, expectedTarget, reason, apply] = process.argv.slice(2);
if (
  !consignmentId ||
  !expectedTarget ||
  !reason ||
  (apply && apply !== '--apply')
)
  throw new Error(
    'Usage: tsx apps/api/src/repair-generated-pickup.ts <cargo-id> <expected-ISO-target> <confirmed-reason> [--apply]',
  );
const client = new pg.Client({ connectionString: config.DATABASE_URL });
try {
  await client.connect();
  console.log(
    JSON.stringify(
      await repairGeneratedPickup(client, {
        consignmentId,
        expectedTarget,
        reason,
        apply: apply === '--apply',
      }),
    ),
  );
} finally {
  await client.end();
}
