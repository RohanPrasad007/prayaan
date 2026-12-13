import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function evaluateConditionalGate({
  affected,
  changes,
  verify,
  database,
}) {
  if (changes !== 'success' || !['true', 'false'].includes(affected)) {
    return 'Path detection failed or did not produce a boolean affected value';
  }
  const required = database === undefined ? { verify } : { verify, database };
  const expected = affected === 'true' ? 'success' : 'skipped';
  for (const [name, result] of Object.entries(required)) {
    if (result !== expected) {
      return `${name} was ${result || 'missing'}; expected ${expected} for affected=${affected}`;
    }
  }
  return null;
}

if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
) {
  const failure = evaluateConditionalGate({
    affected: process.env.VT_CI_AFFECTED,
    changes: process.env.VT_CI_CHANGES_RESULT,
    verify: process.env.VT_CI_VERIFY_RESULT,
    database: process.env.VT_CI_DATABASE_RESULT,
  });
  if (failure) {
    console.error(failure);
    process.exitCode = 1;
  } else {
    console.log('Conditional verification gate passed');
  }
}
