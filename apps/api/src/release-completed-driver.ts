/** Owner-operated recovery; default dry run, one explicit assignment per call. */
import pg from 'pg';
import { z } from 'zod';
import { config } from './config.js';
import { assertMigrationConnection } from './migration-ledger.js';
const args = process.argv.slice(2);
const assignmentId = z.uuid().parse(args[0]);
const apply = args.includes('--apply');
const reason = args
  .find((arg) => arg.startsWith('--reason='))
  ?.slice(9)
  .trim();
if (apply && (!reason || reason.length < 20 || reason.length > 1000))
  throw new Error('Apply requires --reason=<20–1000 character audit note>.');
assertMigrationConnection(config.DATABASE_URL, apply ? 'apply' : 'status');
const q = new pg.Client({
  connectionString: config.DATABASE_URL,
  connectionTimeoutMillis: 10000,
});
try {
  await q.connect();
  await q.query(apply ? 'begin' : 'begin read only');
  const row = (
    await q.query(
      `select a.id as assignment_id,a.trip_id,a.driver_id,a.status as assignment_status,t.status as trip_status,d.duty_status,
    exists(select 1 from app.driver_assignments x where x.driver_id=d.id and x.status in('PENDING_ACK','ACKNOWLEDGED')) as has_active_assignment
    from app.driver_assignments a join app.trips t on t.id=a.trip_id join app.drivers d on d.id=a.driver_id where a.id=$1`,
      [assignmentId],
    )
  ).rows[0];
  if (!row) throw new Error('Assignment not found.');
  let released = false;
  if (apply) {
    released = (
      await q.query('select app.release_completed_assignment($1) as released', [
        assignmentId,
      ])
    ).rows[0].released;
    if (released)
      await q.query(
        `insert into app.trip_events(trip_id,actor_user_id,kind,details)
      values($1,'system:completed-assignment-recovery','DRIVER_DUTY_RECOVERY', $2)`,
        [
          row.trip_id,
          JSON.stringify({ assignmentId, driverId: row.driver_id, reason }),
        ],
      );
  }
  const current = (
    await q.query('select duty_status from app.drivers where id=$1', [
      row.driver_id,
    ])
  ).rows[0];
  await q.query(apply ? 'commit' : 'rollback');
  console.log(
    JSON.stringify({
      mode: apply ? 'apply' : 'dry-run',
      ...row,
      released,
      current_duty_status: current.duty_status,
    }),
  );
} catch (error) {
  await q.query('rollback').catch(() => undefined);
  throw error;
} finally {
  await q.end();
}
