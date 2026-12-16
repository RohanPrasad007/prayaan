import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspectWorkflowSource } from './check-workflow-localization.mjs';
test('rejects new visible copy and semantic labels while accepting translated presentation', () => {
  assert.ok(inspectWorkflowSource('<button>Approve</button>').length);
  assert.ok(
    inspectWorkflowSource('<button aria-label="Approve this request" />')
      .length,
  );
  assert.deepEqual(
    inspectWorkflowSource(
      '<button aria-label={vt("approve")}>{vt("approve")}</button>',
    ),
    [],
  );
});
test('rejects translated identity and business predicates without blocking source records', () => {
  assert.ok(
    inspectWorkflowSource('<input key={workflowText(name)} />').some((error) =>
      error.includes('identity'),
    ),
  );
  assert.ok(
    inspectWorkflowSource(
      'const canPay = workflowText(status) === "APPROVED"',
    ).some((error) => error.includes('predicate')),
  );
  assert.deepEqual(
    inspectWorkflowSource(
      '<input name="quantity" value={draft.quantity} onChange={saveOriginal}><span>{business.name}</span></input>',
    ),
    [],
  );
});
test('guards registered helper prose and permits canonical units and bounded diagnostics', () => {
  assert.ok(
    inspectWorkflowSource(
      'function reason() { return "Refresh before paying again."; }',
    ).length,
  );
  assert.deepEqual(
    inspectWorkflowSource(
      'function reason() { return "Refresh before paying again."; }',
      'view.tsx',
      new Set(['Refresh before paying again.']),
    ),
    [],
  );
  assert.deepEqual(
    inspectWorkflowSource(
      '<p>kg / m³ · ₹</p><p>FLEET_NOTIFICATIONS_UNAVAILABLE</p>',
    ),
    [],
  );
});

test('requires reviewed helper presentation and checks long source text without ambiguous regex recursion', () => {
  assert.ok(
    inspectWorkflowSource('<p>{freightLabel(row)}</p>').some((error) =>
      error.includes('presentation translator'),
    ),
  );
  assert.deepEqual(
    inspectWorkflowSource('<p>{workflowText(freightLabel(row))}</p>'),
    [],
  );
  assert.ok(
    inspectWorkflowSource(
      '<p>' + 'new translated guidance '.repeat(1000) + '</p>',
    ).length,
  );
});
