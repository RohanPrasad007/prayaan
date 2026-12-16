import pg from 'pg';
import {
  assertJudgeTarget,
  seedJudgeDemo,
  judgeSeedOptions,
} from '../src/judge-demo-seed.js';

// Intentionally does not load dotenv or import application config/production pools.
const url = process.env.JUDGE_DEMO_DATABASE_URL;
const installation = process.env.JUDGE_DEMO_INSTALLATION_ID;
if (!url || !installation)
  throw Error(
    'JUDGE_DEMO_DATABASE_URL and JUDGE_DEMO_INSTALLATION_ID are required',
  );
const options = judgeSeedOptions(process.env);
assertJudgeTarget(
  url,
  installation,
  process.env.JUDGE_DEMO_PROJECT_REF,
  options,
);
const args = process.argv.slice(2);
if (args.some((arg) => arg !== '--apply'))
  throw Error('Use seed:judge [--apply]; default is a read-only preflight');
const connection = new pg.Client({ connectionString: url });
await connection.connect();
try {
  await connection.query('begin');
  const result = await seedJudgeDemo(
    connection,
    installation,
    new Date(Date.now() + 7 * 86400000),
    args.includes('--apply'),
    options,
  );
  await connection.query(args.includes('--apply') ? 'commit' : 'rollback');
  console.log(
    JSON.stringify(
      { mode: args.includes('--apply') ? 'applied' : 'preflight', ...result },
      null,
      2,
    ),
  );
} catch (error) {
  await connection.query('rollback');
  throw error;
} finally {
  await connection.end();
}
